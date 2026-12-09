'use client';

import React, { useState } from 'react';

import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";

interface Conversation {
  id: string;
  initials: string;
  name: string;
  lastMessage: string;
  time: string;
  unread?: number;
  online: boolean;
}

interface Message {
  id: string;
  sender: 'them' | 'me';
  text: string;
  time: string;
  attachment?: string;
}

const CONVERSATIONS: Conversation[] = [
  {
    id: 'c1',
    initials: 'SW',
    name: 'Sarah Wilson',
    lastMessage: 'The design looks great! Can ...',
    time: '2 min',
    unread: 2,
    online: true,
  },
  {
    id: 'c2',
    initials: 'MJ',
    name: 'Mike Johnson',
    lastMessage: "I'll send over the contract tomorrow dd dfdfdf dfdf dfdf dfdf df",
    time: '1 hr',
    online: true,
  },
  {
    id: 'c3',
    initials: 'EC',
    name: 'Emily Chen',
    lastMessage: 'Thanks for the quick turnaround!',
    time: '3 hr',
    online: true,
  },
  {
    id: 'c4',
    initials: 'DT',
    name: 'Design Team',
    lastMessage: "Alex: Let's finalize the color p...",
    time: '5 hr',
    unread: 5,
    online: false,
  },
  {
    id: 'c5',
    initials: 'SB',
    name: 'Support Bot',
    lastMessage: 'Your ticket #1234 has been resolved',
    time: '1 day',
    online: true,
  },
  {
    id: 'c5',
    initials: 'SB',
    name: 'Support Bot',
    lastMessage: 'Your ticket #1234 has been resolved',
    time: '1 day',
    online: true,
  },
  {
    id: 'c5',
    initials: 'SB',
    name: 'Support Bot',
    lastMessage: 'Your ticket #1234 has been resolved',
    time: '1 day',
    online: true,
  },
  {
    id: 'c5',
    initials: 'SB',
    name: 'Support Bot',
    lastMessage: 'Your ticket #1234 has been resolved',
    time: '1 day',
    online: true,
  },
  {
    id: 'c5',
    initials: 'SB',
    name: 'Support Bot',
    lastMessage: 'Your ticket #1234 has been resolved',
    time: '1 day',
    online: true,
  },
  {
    id: 'c5',
    initials: 'SB',
    name: 'Support Bot',
    lastMessage: 'Your ticket #1234 has been resolved',
    time: '1 day',
    online: true,
  },
  {
    id: 'c5',
    initials: 'SB',
    name: 'Support Bot',
    lastMessage: 'Your ticket #1234 has been resolved',
    time: '1 day',
    online: true,
  },
];

const INITIAL_MESSAGES: Message[] = [
  { id: 'm1', sender: 'them', text: "Hey! How's the project going?", time: '10:30 AM' },
  {
    id: 'm2',
    sender: 'me',
    text: 'Going well! Just finished the dashboard design.',
    time: '10:32 AM',
  },
  {
    id: 'm3',
    sender: 'them',
    text: "That's awesome! Can you share a preview?",
    time: '10:33 AM',
  },
  {
    id: 'm4',
    sender: 'me',
    text: 'Sure, here it is!',
    attachment: 'dashboard-preview.png',
    time: '10:35 AM',
  },
  {
    id: 'm5',
    sender: 'them',
    text: 'The design looks great! Can we schedule a call?',
    time: '10:40 AM',
  },
];

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState('');
  const convHeight = 400;

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString(), sender: 'me', text: draft, time: 'Just now' },
    ]);
    setDraft('');
  };

  return (
    <div className="container-fluid min-vh-100 px-0">
      <div className="row g-0 min-vh-100">
        {/* Left Conversation Sidebar */}
        <div className="col-12 col-md-5 col-lg-5 border-end border-subtle d-flex flex-column">
          <div className="p-3 border-bottom border-subtle">
            <div className="position-relative">
              <i className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted-slate" />
              <input
                type="text"
                placeholder="Search conversations..."
                className="form-control search-input-dark ps-5 py-2 small"
              />
            </div>
          </div>

          <div className="flex-grow-1x overflow-y-auto" style={{height:convHeight }} >
            {CONVERSATIONS.map((conv, idx) => (
              <div
                key={conv.id}
                className={`p-3 d-flex align-items-center gap-3 border-bottom border-subtle ${
                  idx === 0 ? 'bg-lime-soft' : ''
                }`}
                style={{ cursor: 'pointer' }}
              >
                <div className="position-relative flex-shrink-0 mr-2">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-lime bg-lime-soft"
                    style={{ width: 44, height: 44, fontSize: '0.85rem' }}
                  >
                    {conv.initials}
                  </div>
                  {conv.online && (
                    <span
                      className="position-absolute bottom-0 end-0 rounded-circle border border-dark"
                      style={{ width: 11, height: 11, backgroundColor: '#22c55e' }}
                    />
                  )}
                </div>

                <div className="flex-grow-1 min-w-0">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="fw-semibold small text-truncate">{conv.name}</span>
                    <div>
                      <span className="text-muted-slate" style={{ fontSize: '0.72rem' }}>
                      {conv.time}
                    </span>
                     {conv.unread && (
                      <span
                        className="badge rounded-pill ms-2"
                        style={{
                          backgroundColor: 'var(--accent-lime)',
                          color: '#070b12',
                          fontSize: '0.7rem',
                        }}
                      >
                        {conv.unread}
                      </span>
                    )}
                    </div>
                  </div>
                  <div className="d-flex justify-content-between align-items-center"  >
                    <span className="text-muted-slate small text-truncate-wrap " style={{width:"250px;overflow:hidden !important;"}} >
                      {conv.lastMessage}
                    </span>
                   
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Active Chat Pane */}
        <div className="col-12 col-md-7 col-lg-7 d-flex flex-column min-vh-100">
          {/* Chat Header */}
          <div className="px-4 py-3 border-bottom border-subtle d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center gap-3">
              <div className="position-relative">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-lime bg-lime-soft"
                  style={{ width: 40, height: 40, fontSize: '0.85rem' }}
                >
                  SW
                </div>
                <span
                  className="position-absolute bottom-0 end-0 rounded-circle border border-dark"
                  style={{ width: 10, height: 10, backgroundColor: '#22c55e' }}
                />
              </div>
              <div>
                <div className="fw-bold small">Sarah Wilson</div>
                <div className="text-muted-slate" style={{ fontSize: '0.75rem' }}>
                  Online
                </div>
              </div>
            </div>

            <div className="d-flex gap-3 text-muted-slate">
              <button className="btn btn-link p-0 text-muted-slate">
                <i className="bi bi-telephone" />
              </button>
              <button className="btn btn-link p-0 text-muted-slate">
                <i className="bi bi-camera-video" />
              </button>
              <button className="btn btn-link p-0 text-muted-slate">
                <i className="bi bi-three-dots-vertical" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-grow-1x p-2 d-flex flex-column gap-1 overflow-y-auto" 
          style={{height:(convHeight-50)}}>
            {messages.map((msg) => {
              const isMe = msg.sender === 'me';
              return (
                <div
                  key={msg.id}
                  className={`d-flex flex-column ${
                    isMe ? 'align-items-end' : 'align-items-start'
                  }`}
                >
                  <div
                    className="p-2 rounded-4"
                    style={{
                      width: '90%',
                      backgroundColor: isMe ? 'var(--accent-lime)' : '#141c2b',
                      color: isMe ? '#070b12' : '#f1f5f9',
                    }}
                  >
                    {msg.attachment && (
                      <div
                        className="p-2 px-3 rounded-3 mb-2 d-flex align-items-center gap-2 small fw-medium"
                        style={{ backgroundColor: 'rgba(0,0,0,0.1)' }}
                      >
                        <i className="bi bi-image" />
                        <span>{msg.attachment}</span>
                      </div>
                    )}
                    <div className="small fw-medium">{msg.text}</div>
                    <div
                      className="text-end mt-1"
                      style={{
                        fontSize: '0.68rem',
                        opacity: 0.75,
                      }}
                    >
                      {msg.time} {isMe && <i className="bi bi-check2-all ms-1" />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Message Input Bar */}
          <form
            onSubmit={sendMessage}
            className="p-3 border-top border-subtle d-flex align-items-center gap-3"
          >
            <button type="button" className="btn btn-link p-0 text-muted-slate fs-5">
              <i className="bi bi-paperclip" />
            </button>
            <div className="position-relative flex-grow-1">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type a message..."
                className="form-control search-input-dark rounded-pill pe-5 py-2 small"
              />
              <i className="bi bi-emoji-smile position-absolute top-50 end-0 translate-middle-y me-3 text-muted-slate" />
            </div>
            <button type="submit" className="btn btn-lime px-3 py-2">
              <i className="bi bi-send" />
            </button>
          </form>
        </div>
      </div>
      
          
            <JqueryMin />
            <BootstrapBundle />
            <MomentMin />
            <OverlayScrollbarsInit /> 
            <CustomMin />
    </div>
  );
}