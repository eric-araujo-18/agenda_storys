import { createContext, useContext } from 'react';
import type { Brand } from '../lib/brand';
import type { AgendaData } from '../lib/schedule';
import type { PageModel, StoryModel, TextContext } from '../engine/model';
import type { Project } from '../engine/types';

export interface EditorContextValue {
  project: Project;
  model: StoryModel;
  page: PageModel;
  ctx: TextContext;
  brand: Brand;
  agenda: AgendaData;
}

export const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditorContext(): EditorContextValue {
  const v = useContext(EditorContext);
  if (!v) throw new Error('EditorContext ausente');
  return v;
}
