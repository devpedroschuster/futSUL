"use client"

import { useState, useRef, useEffect } from "react"
import { updateStickyNote, deleteStickyNote } from "@/app/actions/tasks"
import { Trash2 } from "lucide-react"
import dynamic from "next/dynamic"
import 'react-quill-new/dist/quill.snow.css'

// @ts-ignore
const ReactQuill = dynamic(() => import('react-quill-new'), { 
  ssr: false, 
  loading: () => <div className="p-4 text-xs text-muted-foreground font-bold">Carregando editor...</div> 
}) as any

const COLORS = ['bg-amber-100', 'bg-rose-100', 'bg-blue-100', 'bg-emerald-100', 'bg-purple-100']

const QUILL_MODULES = {
  toolbar: [
    [{ 'size': ['small', false, 'large'] }],
    ['bold', 'italic', 'underline'],
    [{ 'color': [] }],
    [{ 'list': 'check' }, { 'list': 'ordered'}, { 'list': 'bullet' }],
    ['clean']
  ]
};

export function StickyBoard({ initialNotes }: { initialNotes: any[] }) {
  const [notes, setNotes] = useState(initialNotes)
  const boardRef = useRef<HTMLDivElement>(null)

  const draggingIdRef = useRef<string | null>(null)
  const offsetRef = useRef({ x: 0, y: 0 })
  const dragPositionRef = useRef<{ x: number; y: number } | null>(null)
  const highestZRef = useRef(100)

  // Tracks IDs currently being dragged or recently saved — skip server sync for these
  const pendingSaveRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    setNotes(prev => {
      const localMap = new Map(prev.map(n => [n.id, n]));

      const merged = initialNotes.map(serverNote => {
        const local = localMap.get(serverNote.id);
        // If this note is mid-drag or has a pending save, keep ALL local visual state
        if (local && pendingSaveRef.current.has(serverNote.id)) {
          return local;
        }
        if (local) {
          return {
            ...serverNote,
            x_pos: local.x_pos,
            y_pos: local.y_pos,
            z_index: local.z_index,
            width: local.width,
            height: local.height,
          };
        }
        return serverNote;
      });

      return merged;
    });

    if (initialNotes.length > 0) {
      const serverMax = Math.max(...initialNotes.map(n => n.z_index || 1));
      if (serverMax > highestZRef.current) {
        highestZRef.current = serverMax;
      }
    }
  }, [initialNotes]);

  const maxBoardHeight = Math.max(800, ...notes.map(n => (n.y_pos || 0) + (n.height || 250) + 100))

  const handlePointerDown = (e: React.PointerEvent, note: any) => {
    const newZ = highestZRef.current + 1;
    highestZRef.current = newZ;
    handleLocalUpdate(note.id, { z_index: newZ });

    if ((e.target as HTMLElement).closest('button')) return;

    draggingIdRef.current = note.id;
    dragPositionRef.current = { x: note.x_pos, y: note.y_pos };

    if (boardRef.current) {
      const rect = boardRef.current.getBoundingClientRect()
      offsetRef.current = {
        x: e.clientX - rect.left - note.x_pos,
        y: e.clientY - rect.top - note.y_pos
      }
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const id = draggingIdRef.current;
    if (!id || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect()
    
    let newX = e.clientX - rect.left - offsetRef.current.x
    let newY = e.clientY - rect.top - offsetRef.current.y

    if (newX < 0) newX = 0;
    if (newY < 0) newY = 0;

    // Track the real-time position in a ref so handlePointerUp always has the latest
    dragPositionRef.current = { x: newX, y: newY };
    handleLocalUpdate(id, { x_pos: newX, y_pos: newY })
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    const id = draggingIdRef.current;
    if (id && dragPositionRef.current) {
      const { x, y } = dragPositionRef.current;
      const z = highestZRef.current;

      // Mark as pending so the useEffect won't overwrite this note on next server sync
      pendingSaveRef.current.add(id);

      updateStickyNote(id, { x_pos: x, y_pos: y, z_index: z }).finally(() => {
        // Once saved, allow server to sync this note again
        pendingSaveRef.current.delete(id);
      });

      draggingIdRef.current = null;
      dragPositionRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  const handleLocalUpdate = (id: string, updates: any) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, ...updates } : n))
  }

  const handleSaveData = (id: string, field: string, value: any) => {
    updateStickyNote(id, { [field]: value });
  }

  const handleMouseUpResize = (e: React.MouseEvent, noteId: string) => {
    const el = document.getElementById(`note-${noteId}`);
    if (el) {
      const newWidth = el.offsetWidth;
      const newHeight = el.offsetHeight;
      const note = notes.find(n => n.id === noteId);
      
      if (note && (newWidth !== note.width || newHeight !== note.height)) {
        handleLocalUpdate(noteId, { width: newWidth, height: newHeight });
        handleSaveData(noteId, 'width', newWidth);
        handleSaveData(noteId, 'height', newHeight);
      }
    }
  }

  return (
    <>
      <div 
        ref={boardRef}
        className="relative w-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-muted border border-border rounded-xl shadow-inner"
        style={{ minHeight: `${maxBoardHeight}px`, transition: 'min-height 0.3s ease' }}
      >
        {notes.map(note => (
          <div
            id={`note-${note.id}`}
            key={note.id}
            onMouseUp={(e) => handleMouseUpResize(e, note.id)}
            style={{
              left: `${note.x_pos}px`,
              top: `${note.y_pos}px`,
              width: `${note.width || 250}px`,
              height: `${note.height || 250}px`,
              zIndex: note.z_index,
            }}
            className={`absolute flex flex-col shadow-md hover:shadow-xl transition-shadow border border-foreground/10 rounded-sm overflow-hidden resize quill-post-it ${note.color}`}
          >
            {/* BARRA SUPERIOR (Arrastar e Ações) */}
            <div 
              onPointerDown={(e) => handlePointerDown(e, note)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="h-8 shrink-0 bg-foreground/5 hover:bg-foreground/10 flex justify-between items-center px-2 cursor-grab active:cursor-grabbing border-b border-foreground/5"
            >
              <div className="flex gap-1">
                {COLORS.map(color => (
                  <button
                    key={color}
                    title="Mudar cor"
                    aria-label="Mudar cor"
                    onClick={() => {
                      handleLocalUpdate(note.id, { color });
                      handleSaveData(note.id, 'color', color);
                    }}
                    className={`w-3 h-3 rounded-full border border-foreground/20 hover:scale-110 transition-transform ${color}`}
                  />
                ))}
              </div>
              <button 
                title="Excluir adesivo"
                aria-label="Excluir adesivo"
                onClick={() => {
                  setNotes(notes.filter(n => n.id !== note.id));
                  deleteStickyNote(note.id);
                }}
                className="text-muted-foreground hover:text-red-500 transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </div>

            {/* EDITOR DE TEXTO RICO / CHECKLISTS */}
            <ReactQuill 
              theme="snow"
              value={note.description || ''}
              
              onChange={(content: string) => {
                if (content !== note.description) {
                  handleLocalUpdate(note.id, { description: content });
                }
              }}
              
              onBlur={() => handleSaveData(note.id, 'description', note.description)}
              placeholder="Digite aqui ou crie um checklist..."
              
              modules={QUILL_MODULES} 
              
              className="flex-1 overflow-hidden flex flex-col"
            />
          </div>
        ))}
        
        {notes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground font-medium pointer-events-none">
            O mural está vazio. Clique em "Novo Adesivo" para começar.
          </div>
        )}
      </div>
    </>
  )
}