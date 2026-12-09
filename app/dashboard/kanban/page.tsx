'use client';

import React, { useState } from 'react';
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";

interface Tag {
  label: string;
  bg: string;
  color: string;
}

interface TaskCard {
  id: string;
  title: string;
  description?: string;
  tags: Tag[];
  dueDate?: string;
  comments?: number;
  attachments?: number;
  assignee?: string;
  priority?: 'high' | 'medium' | 'low';
}

interface Column {
  id: string;
  title: string;
  headerBg: string;
  tasks: TaskCard[];
}

const INITIAL_COLUMNS: Column[] = [
  {
    id: 'backlog',
    title: 'Backlog',
    headerBg: '#131b2b',
    tasks: [
      {
        id: 't1',
        title: 'Research competitor pricing',
        tags: [{ label: 'research', bg: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }],
        comments: 2,
      },
      {
        id: 't2',
        title: 'Create user personas',
        tags: [
          { label: 'design', bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' },
          { label: 'ux', bg: 'rgba(236, 72, 153, 0.15)', color: '#f472b6' },
        ],
        comments: 5,
        attachments: 2,
        priority: 'medium',
      },
    ],
  },
  {
    id: 'todo',
    title: 'To Do',
    headerBg: '#0c2442',
    tasks: [
      {
        id: 't3',
        title: 'Design new landing page',
        description: 'Create wireframes and mockups for the new marketing site',
        tags: [{ label: 'design', bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' }],
        dueDate: 'Jan 25',
        comments: 8,
        attachments: 3,
        assignee: 'SW',
        priority: 'medium',
      },
      {
        id: 't4',
        title: 'Set up analytics dashboard',
        tags: [{ label: 'dev', bg: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' }],
        comments: 1,
        assignee: 'MJ',
        priority: 'low',
      },
    ],
  },
  {
    id: 'in-progress',
    title: 'In Progress',
    headerBg: '#3a2a12',
    tasks: [
      {
        id: 't5',
        title: 'Implement user authentication',
        description: 'Add OAuth providers and email/password login',
        tags: [
          { label: 'dev', bg: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' },
          { label: 'security', bg: 'rgba(239, 68, 68, 0.15)', color: '#f87171' },
        ],
        dueDate: 'Jan 20',
        comments: 12,
        attachments: 1,
        assignee: 'AK',
        priority: 'high',
      },
      {
        id: 't6',
        title: 'Write API documentation',
        tags: [{ label: 'docs', bg: 'rgba(34, 197, 94, 0.15)', color: '#4ade80' }],
        comments: 3,
        assignee: 'EC',
        priority: 'low',
      },
    ],
  },
  {
    id: 'review',
    title: 'Review',
    headerBg: '#273517',
    tasks: [
      {
        id: 't7',
        title: 'Code review: Payment integration',
        tags: [
          { label: 'dev', bg: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' },
          { label: 'payments', bg: 'rgba(16, 185, 129, 0.15)', color: '#34d399' },
        ],
        comments: 6,
        attachments: 2,
        assignee: 'JD',
        priority: 'medium',
      },
    ],
  },
  {
    id: 'done',
    title: 'Done',
    headerBg: '#0e3023',
    tasks: [
      {
        id: 't8',
        title: 'Setup CI/CD pipeline',
        tags: [{ label: 'devops', bg: 'rgba(6, 182, 212, 0.15)', color: '#22d3ee' }],
        comments: 4,
        attachments: 1,
        priority: 'medium',
      },
      {
        id: 't9',
        title: 'Design system documentation',
        tags: [
          { label: 'design', bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' },
          { label: 'docs', bg: 'rgba(34, 197, 94, 0.15)', color: '#4ade80' },
        ],
        comments: 2,
        attachments: 5,
        priority: 'low',
      },
    ],
  },
];

export default function KanbanBoardPage() {
  const [columns, setColumns] = useState<Column[]>(INITIAL_COLUMNS);
  const [draggedTask, setDraggedTask] = useState<{ taskId: string; fromColId: string } | null>(null);

  const handleDrop = (targetColId: string) => {
    if (!draggedTask || draggedTask.fromColId === targetColId) return;

    let movedTask: TaskCard | undefined;
    const withoutTask = columns.map((col) => {
      if (col.id === draggedTask.fromColId) {
        movedTask = col.tasks.find((t) => t.id === draggedTask.taskId);
        return { ...col, tasks: col.tasks.filter((t) => t.id !== draggedTask.taskId) };
      }
      return col;
    });

    if (movedTask) {
      setColumns(
        withoutTask.map((col) =>
          col.id === targetColId ? { ...col, tasks: [...col.tasks, movedTask!] } : col
        )
      );
    }
    setDraggedTask(null);
  };

  return (
    <div className="container-fluid p-4 min-vh-100 d-flex flex-column">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Kanban Board</h1>
          <p className="text-muted-slate small mb-0">
            Drag and drop tasks to update their status.
          </p>
        </div>
        <button className="btn btn-lime px-3 py-2 small">
          <i className="bi bi-plus-lg me-2" />
          Add Task
        </button>
      </div>

      {/* Horizontal Columns */}
      <div className="d-flex gap-3 overflow-x-auto pb-3 flex-grow-1 align-items-start">
        {columns.map((col) => (
          <div
            key={col.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(col.id)}
            className="rounded-4 overflow-hidden flex-shrink-0 border border-subtle"
            style={{ width: 320, backgroundColor: '#0b101a' }}
          >
            {/* Column Header */}
            <div
              className="px-3 py-3 d-flex justify-content-between align-items-center"
              style={{ backgroundColor: col.headerBg }}
            >
              <div className="d-flex align-items-center gap-2">
                <span className="fw-bold fs-5">{col.title}</span>
                <span className="badge rounded-pill bg-dark bg-opacity-50 text-light">
                  {col.tasks.length}
                </span>
              </div>
              <button className="btn btn-link p-0 text-muted-slate">
                <i className="bi bi-three-dots" />
              </button>
            </div>

            {/* Cards List */}
            <div className="p-3 d-flex flex-column gap-3">
              {col.tasks.map((task) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={() => setDraggedTask({ taskId: task.id, fromColId: col.id })}
                  className="app-card p-3"
                  style={{ cursor: 'grab' }}
                >
                  {/* Tags */}
                  <div className="d-flex flex-wrap gap-2 mb-2">
                    {task.tags.map((tag) => (
                      <span
                        key={tag.label}
                        className="badge rounded-pill fw-medium"
                        style={{
                          backgroundColor: tag.bg,
                          color: tag.color,
                          fontSize: '0.72rem',
                        }}
                      >
                        {tag.label}
                      </span>
                    ))}
                  </div>

                  {/* Title & Description */}
                  <h3 className="h6 fw-bold mb-1">{task.title}</h3>
                  {task.description && (
                    <p className="text-muted-slate small mb-3">{task.description}</p>
                  )}

                  {/* Footer Meta */}
                  <div className="d-flex justify-content-between align-items-center mt-2 pt-1 text-muted-slate small">
                    <div className="d-flex align-items-center gap-3">
                      {task.dueDate && (
                        <span>
                          <i className="bi bi-calendar3 me-1" />
                          {task.dueDate}
                        </span>
                      )}
                      {task.comments !== undefined && (
                        <span>
                          <i className="bi bi-chat-square me-1" />
                          {task.comments}
                        </span>
                      )}
                      {task.attachments !== undefined && (
                        <span>
                          <i className="bi bi-paperclip me-1" />
                          {task.attachments}
                        </span>
                      )}
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      {task.priority === 'high' && (
                        <i className="bi bi-fire text-warning" />
                      )}
                      {task.priority === 'medium' && (
                        <span
                          className="rounded-circle d-inline-block"
                          style={{ width: 7, height: 7, backgroundColor: '#f59e0b' }}
                        />
                      )}
                      {task.priority === 'low' && (
                        <i className="bi bi-circle-half text-info" style={{ fontSize: '0.7rem' }} />
                      )}
                      {task.assignee && (
                        <span
                          className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold text-lime bg-lime-soft"
                          style={{ width: 26, height: 26, fontSize: '0.7rem' }}
                        >
                          {task.assignee}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <button className="btn btn-link text-decoration-none text-muted-slate text-start px-1 py-1 small">
                <i className="bi bi-plus-lg me-2" />
                Add a card
              </button>
            </div>
          </div>
        ))}
      </div>
      
                
                  <JqueryMin />
                  <BootstrapBundle />
                  <MomentMin />
                  <OverlayScrollbarsInit /> 
                  <CustomMin />
    </div>
  );
}