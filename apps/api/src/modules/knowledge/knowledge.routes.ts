import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@neqtra/database';
import { NotFoundError } from '@neqtra/shared';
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
