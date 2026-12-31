import { prisma } from '@nexum/shared';
import { indexDocument, removeFromIndex } from './orama-index.service.js';

export function findAll(projectId?: string) {
  return prisma.document.findMany({
    where: projectId ? { projectId } : undefined,
    orderBy: { createdAt: 'desc' },
  });
}

export function findById(id: string) {
  return prisma.document.findUnique({ where: { id } });
}

export async function create(title: string, projectId: string) {
  const doc = await prisma.document.create({ data: { title, projectId } });
  indexDocument(doc.id, doc.title, doc.content, doc.projectId).catch(() => {});
  return doc;
}

export async function update(id: string, data: { title?: string; content?: unknown }) {
  const doc = await prisma.document.update({
    where: { id },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.content !== undefined && { content: data.content as any }),
    },
  });
  indexDocument(doc.id, doc.title, doc.content, doc.projectId).catch(() => {});
  return doc;
}

export async function move(id: string, projectId: string) {
  const [item, target] = await Promise.all([
    prisma.document.findUnique({ where: { id }, select: { id: true } }),
    prisma.project.findUnique({ where: { id: projectId }, select: { id: true } }),
  ]);
  if (!item) throw new Error('El documento no existe.');
  if (!target) throw new Error('El proyecto destino no existe.');

  const doc = await prisma.document.update({
    where: { id },
    data: { projectId },
  });
  indexDocument(doc.id, doc.title, doc.content, doc.projectId).catch(() => {});
  return doc;
}

export async function remove(id: string) {
  const doc = await prisma.document.delete({ where: { id } });
  removeFromIndex(id).catch(() => {});
  return doc;
}
