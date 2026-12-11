import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@neqtra/database';
import { NotFoundError, ValidationError } from '@neqtra/shared';
import { chunkText, rankKnowledgeChunks } from '@neqtra/ai-engine';
import {
  requireAuth,
  requirePermission,
  requireTenantContext,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

export const knowledgeRouter = Router();

knowledgeRouter.use(requireAuth, requireTenantContext);

async function resolveWorkspaceId(req: AuthenticatedRequest): Promise<string> {
  if (req.tenant?.workspaceId) return req.tenant.workspaceId;
  const ws = await prisma.workspace.findFirst({
    where: { organizationId: req.tenant!.organizationId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  if (!ws) throw new NotFoundError('Workspace');
  return ws.id;
}

knowledgeRouter.get(
  '/documents',
  requirePermission('knowledge:read'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const workspaceId = await resolveWorkspaceId(req);
      const docs = await prisma.knowledgeDocument.findMany({
        where: { organizationId: req.tenant!.organizationId, workspaceId },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: docs });
    } catch (err) {
      next(err);
    }
  }
);

knowledgeRouter.post(
  '/documents',
  requirePermission('knowledge:write'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const workspaceId = await resolveWorkspaceId(req);
      const input = z
        .object({
          title: z.string().trim().min(2).max(200),
          sourceType: z.enum(['manual', 'faq', 'txt', 'csv', 'pdf', 'docx', 'url']).default('manual'),
          sourceUrl: z.string().url().optional().or(z.literal('')),
          content: z.string().trim().min(10).max(100000),
        })
        .parse(req.body);

      const chunks = chunkText(input.content);

      const doc = await prisma.knowledgeDocument.create({
        data: {
          organizationId: req.tenant!.organizationId,
          workspaceId,
          title: input.title,
          sourceType: input.sourceType,
          sourceUrl: input.sourceUrl || null,
          status: 'READY',
          chunkCount: chunks.length,
          chunks: {
            create: chunks.map((c) => ({
              organizationId: req.tenant!.organizationId,
              chunkIndex: c.chunkIndex,
              content: c.content,
              tokenCount: c.tokenCount,
              embeddingJson: c.embedding,
            })),
          },
        },
      });

      res.status(201).json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }
);

knowledgeRouter.delete(
  '/documents/:id',
  requirePermission('knowledge:write'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const existing = await prisma.knowledgeDocument.findFirst({
        where: { id: String(req.params.id), organizationId: req.tenant!.organizationId },
      });
      if (!existing) throw new NotFoundError('KnowledgeDocument');
      await prisma.knowledgeDocument.delete({ where: { id: existing.id } });
      res.json({ success: true, data: { deleted: true } });
    } catch (err) {
      next(err);
    }
  }
);

knowledgeRouter.post(
  '/retrieve',
  requirePermission('knowledge:read'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const workspaceId = await resolveWorkspaceId(req);
      const { query, topK } = z
        .object({
          query: z.string().trim().min(2).max(1000),
          topK: z.coerce.number().int().min(1).max(10).default(4),
        })
        .parse(req.body);

      const chunks = await prisma.knowledgeChunk.findMany({
        where: {
          organizationId: req.tenant!.organizationId,
          document: { workspaceId, status: 'READY' },
        },
        include: { document: { select: { id: true, title: true } } },
        take: 200,
      });

      const results = rankKnowledgeChunks(
        query,
        chunks.map((c) => ({
          documentId: c.document.id,
          documentTitle: c.document.title,
          chunkIndex: c.chunkIndex,
          content: c.content,
          embedding: Array.isArray(c.embeddingJson) ? (c.embeddingJson as number[]) : null,
        })),
        topK
      );

      res.json({ success: true, data: results });
    } catch (err) {
      next(err);
    }
  }
);

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === '::1' ||
    lower.startsWith('[::1]') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

knowledgeRouter.post(
  '/extract-url',
  requirePermission('knowledge:write'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { url } = z
        .object({
          url: z.string().trim().min(4).max(500),
        })
        .parse(req.body);

      const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      let parsed: URL;
      try {
        parsed = new URL(normalized);
      } catch {
        throw new ValidationError('Please enter a valid website URL.');
      }

      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new ValidationError('Only http and https URLs are supported.');
      }
      if (isBlockedHostname(parsed.hostname)) {
        throw new ValidationError('Private or local network URLs cannot be fetched.');
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let html = '';
      try {
        const response = await fetch(parsed.toString(), {
          method: 'GET',
          redirect: 'follow',
          signal: controller.signal,
          headers: {
            'User-Agent': 'NeqtraAI-MetadataBot/1.0 (+https://ai.neqtra.com)',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          },
        });
        if (!response.ok) {
          throw new ValidationError(`Website returned HTTP ${response.status}`);
        }
        const rawText = await response.text();
        html = rawText.slice(0, 512_000);
      } finally {
        clearTimeout(timeout);
      }

      const ogSiteName =
        /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i.exec(html)?.[1] ??
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i.exec(html)?.[1];
      const titleTag = /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1];
      const metaDesc =
        /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(html)?.[1] ??
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i.exec(html)?.[1] ??
        /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i.exec(html)?.[1];
      const h1Tag = /<h1[^>]*>([\s\S]*?)<\/h1>/i
        .exec(html)?.[1]
        ?.replace(/<[^>]+>/g, ' ');

      const domainBase = parsed.hostname.replace(/^www\./i, '').split('.')[0] ?? '';
      const fallbackCompany = domainBase
        ? domainBase.charAt(0).toUpperCase() + domainBase.slice(1)
        : '';

      const cleanTitle = titleTag ? decodeHtmlEntities(titleTag) : '';
      const companyName = ogSiteName
        ? decodeHtmlEntities(ogSiteName)
        : cleanTitle
          ? cleanTitle.split(/\s*[|\-–—:]\s*/)[0]?.trim() || fallbackCompany
          : fallbackCompany;

      const whatCompanyDoes = metaDesc
        ? decodeHtmlEntities(metaDesc)
        : h1Tag
          ? decodeHtmlEntities(h1Tag)
          : cleanTitle;

      const whatYouSell =
        h1Tag && metaDesc && decodeHtmlEntities(h1Tag) !== decodeHtmlEntities(metaDesc)
          ? decodeHtmlEntities(h1Tag)
          : '';

      res.json({
        success: true,
        data: {
          url: parsed.toString(),
          companyName,
          whatCompanyDoes,
          whatYouSell,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
