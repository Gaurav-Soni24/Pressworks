import { useCallback, useMemo, useReducer } from 'react';

const HISTORY_LIMIT = 80;
const COALESCE_MS = 700;

/**
 * Designer document state with undo/redo.
 *  - `checkpoint` snapshots before a drag; `patch` with transient:true then
 *    updates live without flooding history.
 *  - Panel edits pass a coalesceKey so typing a word is one undo step.
 */
function reducer(state, action) {
  const push = (nextDesign, coalesceKey) => {
    const now = Date.now();
    const coalesce = coalesceKey && state.lastKey === coalesceKey && now - state.lastAt < COALESCE_MS;
    return {
      ...state,
      design: nextDesign,
      past: coalesce ? state.past : [...state.past.slice(-HISTORY_LIMIT), state.design],
      future: [],
      lastKey: coalesceKey ?? null,
      lastAt: now,
      dirty: true,
    };
  };
  const mapElements = (fn) => ({ ...state.design, elements: fn(state.design.elements) });

  switch (action.type) {
    case 'load':
      return { design: action.design, selectedId: null, past: [], future: [], lastKey: null, lastAt: 0, dirty: false };
    case 'checkpoint':
      return { ...state, past: [...state.past.slice(-HISTORY_LIMIT), state.design], future: [], lastKey: null, dirty: true };
    case 'patch': {
      const next = mapElements((els) => els.map((el) => (el.id === action.id ? { ...el, ...action.changes } : el)));
      return action.transient ? { ...state, design: next } : push(next, action.coalesceKey ?? `${action.id}:${Object.keys(action.changes).join(',')}`);
    }
    case 'add':
      return { ...push(mapElements((els) => [...els, action.element])), selectedId: action.element.id };
    case 'remove':
      return { ...push(mapElements((els) => els.filter((el) => el.id !== action.id))), selectedId: null };
    case 'reorder': {
      const els = [...state.design.elements];
      const from = els.findIndex((el) => el.id === action.id);
      const to = Math.max(0, Math.min(els.length - 1, from + action.delta));
      if (from < 0 || from === to) return state;
      const [moved] = els.splice(from, 1);
      els.splice(to, 0, moved);
      return push({ ...state.design, elements: els });
    }
    case 'background':
      return push({ ...state.design, background: action.color }, 'background');
    case 'replace':
      return { ...push(action.design), selectedId: null };
    case 'select':
      return state.selectedId === action.id ? state : { ...state, selectedId: action.id };
    case 'undo': {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      return { ...state, design: previous, past: state.past.slice(0, -1), future: [state.design, ...state.future], lastKey: null, dirty: true };
    }
    case 'redo': {
      if (!state.future.length) return state;
      const [next, ...rest] = state.future;
      return { ...state, design: next, past: [...state.past, state.design], future: rest, lastKey: null, dirty: true };
    }
    case 'saved':
      return { ...state, dirty: false };
    default:
      return state;
  }
}

export function useDesignerState(initialDesign) {
  const [state, dispatch] = useReducer(reducer, null, () => ({
    design: initialDesign,
    selectedId: null,
    past: [],
    future: [],
    lastKey: null,
    lastAt: 0,
    dirty: false,
  }));

  const selected = useMemo(() => state.design.elements.find((el) => el.id === state.selectedId) ?? null, [state.design.elements, state.selectedId]);

  const actions = useMemo(
    () => ({
      load: (design) => dispatch({ type: 'load', design }),
      checkpoint: () => dispatch({ type: 'checkpoint' }),
      patch: (id, changes, opts = {}) => dispatch({ type: 'patch', id, changes, ...opts }),
      add: (element) => dispatch({ type: 'add', element }),
      remove: (id) => dispatch({ type: 'remove', id }),
      reorder: (id, delta) => dispatch({ type: 'reorder', id, delta }),
      setBackground: (color) => dispatch({ type: 'background', color }),
      replace: (design) => dispatch({ type: 'replace', design }),
      select: (id) => dispatch({ type: 'select', id }),
      undo: () => dispatch({ type: 'undo' }),
      redo: () => dispatch({ type: 'redo' }),
      markSaved: () => dispatch({ type: 'saved' }),
    }),
    [],
  );

  const duplicate = useCallback(
    (el, area, newId) => {
      const offset = 3;
      const copy = { ...el, id: newId(el.type), x: Math.min(el.x + offset, area.x + area.width - el.width), y: Math.min(el.y + offset, area.y + area.height - el.height) };
      actions.add(copy);
    },
    [actions],
  );

  return { ...state, selected, actions, duplicate, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
