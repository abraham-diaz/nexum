import type { RequestHandler } from 'express';
import * as databasesService from '../services/databases.service.js';

export const list: RequestHandler = async (req, res) => {
  const projectId = req.query.projectId as string | undefined;
  const databases = await databasesService.findAll(projectId);
  res.json(databases);
};

export const getById: RequestHandler = async (req, res) => {
  const db = await databasesService.findById(req.params.id);
  if (!db) return res.status(404).json({ error: 'Database not found' });
  res.json(db);
};

export const create: RequestHandler = async (req, res) => {
  const { name, projectId, templateId } = req.body;
  const db = templateId
    ? await databasesService.createFromTemplate(name, projectId, templateId)
    : await databasesService.create(name, projectId);
  res.status(201).json(db);
};

export const update: RequestHandler = async (req, res) => {
  const db = await databasesService.update(req.params.id, req.body.name);
  res.json(db);
};

export const move: RequestHandler = async (req, res) => {
  const { projectId } = req.body;
  if (typeof projectId !== 'string' || !projectId) {
    return res.status(400).json({ error: 'Elige un proyecto de destino.' });
  }
  try {
    res.json(await databasesService.move(req.params.id, projectId));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'No se pudo mover.' });
  }
};

export const remove: RequestHandler = async (req, res) => {
  await databasesService.remove(req.params.id);
  res.status(204).end();
};

export const listTemplates: RequestHandler = async (_req, res) => {
  const templates = databasesService.getTemplates();
  res.json(templates);
};

export const updateViewType: RequestHandler = async (req, res) => {
  const db = await databasesService.updateViewType(req.params.id, req.body.viewType);
  res.json(db);
};
