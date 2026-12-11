'use client';

import { memo, useEffect, useRef, useState } from 'react';
import Stickers, { HeartSticker, MiniHeart } from './stickers';
import { MAX_TEXT_LENGTH, TEXT_LIMIT_MESSAGE } from './text-limit';
import useItems from './use-items';

const EXT = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'bmp'],
  video: ['mp4', 'webm', 'mov', 'm4v'],
  audio: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'],
};
const kindOf = (name) => {
  const ext = name.split('.').pop().toLowerCase();
  return Object.keys(EXT).find((k) => EXT[k].includes(ext)) || 'file';
};
const extLabel = (name) => {
  const parts = name.split('.');
  const ext = parts.length > 1 ? parts.pop() : '';
  return ext && ext.length <= 4 ? ext : 'file';
};
const fmtTime = (t) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const safeName = (name) => name.replace(/[^\w.\- ()]/g, '_') || 'file';
const tone = (s) => `t${[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 5}`;
const PARALLEL_UPLOADS = 3;

async function save(body) {
  const response = await fetch('/api/items', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'could not save');
  return result.item;
}

const ClipIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
  </svg>
);
const SendIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

export default function Home() {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [uploadStatus, setUploadStatus] = useState('');
  const [textError, setTextError] = useState('');
  const [pendingText, setPendingText] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [drag, setDrag] = useState(false);
  const picker = useRef(null);
  const box = useRef(null);
  const feed = useRef(null);

  const older = useRef(null);
  const { items, addItems } = useItems(feed, older);
  const sendingText = useRef(false);
  const textRetry = useRef(null);
  const activeBatch = useRef(null);
  const fileRetries = useRef(new WeakMap());
  const textLimitStatus = text.length === MAX_TEXT_LENGTH ? TEXT_LIMIT_MESSAGE : '';
  const status = textError || uploadStatus || (pendingText ? 'sending…' : textLimitStatus);
  const showPending = pendingText && !items?.some((item) => item.id === pendingText.id);

  // grow the message box with its text
  useEffect(() => {
    const t = box.current;
    t.style.height = 'auto';
    t.style.height = `${Math.min(t.scrollHeight, 140)}px`;
  }, [text]);

  // copy the FileList right away: the browser empties it once the event ends
  const addFiles = (list) => {
    const picked = Array.from(list);
    if (picked.length) setFiles((f) => [...f, ...picked]);
  };

  async function sendText(draft) {
    sendingText.current = true;
    const id = textRetry.current?.text === draft ? textRetry.current.id : crypto.randomUUID();
    textRetry.current = { id, text: draft };
    setTextError('');
    setPendingText({ id, kind: 'text', text: draft, time: new Date().toISOString() });
    try {
      addItems([await save({ id, text: draft })]);
      textRetry.current = null;
      setText((current) => current === draft ? '' : current);
    } catch (error) {
      setTextError(`oops, failed: ${error.message}`);
    } finally {
      sendingText.current = false;
      setPendingText(null);
    }
  }

  async function sendFiles(batch) {
    activeBatch.current = new Set(batch);
    setUploading(true);
    setUploadStatus('uploading…');

    let next = 0;
    let failure;
    try {
      const { upload } = await import('@vercel/blob/client');
      async function worker() {
        while (next < batch.length) {
          const file = batch[next++];
          const attachment = fileRetries.current.get(file) || { id: crypto.randomUUID() };
          fileRetries.current.set(file, attachment);
          try {
            if (!attachment.url) {
              const blob = await upload(`files/${crypto.randomUUID()}/${safeName(file.name)}`, file, {
                access: 'public',
                handleUploadUrl: '/api/upload',
                multipart: file.size > 100 * 1024 * 1024,
                onUploadProgress: ({ percentage }) => {
                  setUploadStatus(`uploading ${file.name} · ${Math.round(percentage)}%`);
                },
              });
              attachment.url = blob.url;
            }
            addItems([await save({ id: attachment.id, url: attachment.url })]);
            fileRetries.current.delete(file);
            setFiles((current) => current.filter((entry) => entry !== file));
          } catch (error) {
            failure ??= `${file.name}: ${error.message}`;
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(PARALLEL_UPLOADS, batch.length) }, worker));
    } catch (error) {
      failure = error.message;
    } finally {
      activeBatch.current = null;
      setUploading(false);
      setUploadStatus(failure ? `oops, failed: ${failure}` : '');
    }
  }

  function send() {
    if (text.trim() && !sendingText.current) void sendText(text);
    if (files.length && !activeBatch.current) void sendFiles(files);
    feed.current?.scrollTo({ top: 0 });
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        addFiles(e.dataTransfer.files);
      }}
    >
      <Stickers />

      <h1 className="title">
        droppad <MiniHeart />
      </h1>

      <div className="feed" ref={feed}>
        <div style={{ flex: `0 0 ${files.length || status ? 160 : 112}px` }} />
        {showPending && <Message key={pendingText.id} it={pendingText} />}
        {items === null && !showPending ? (
          <div className="empty">loading…</div>
        ) : items?.length === 0 && !showPending ? (
          <div className="empty">
            <HeartSticker />
            <p>nothing here yet, say hi!</p>
          </div>
        ) : (
          items?.map((it) => <Message key={it.id} it={it} />)
        )}
        <div ref={older} style={{ flex: '0 0 72px' }} />
      </div>

      <div className={`composer${drag ? ' drag' : ''}`}>
        {status && <div className="status">{status}</div>}
        {files.length > 0 && (
          <div className="chips">
            {files.map((f, i) => (
              <span className="chip" key={i}>
                <span>{f.name}</span>
                <button disabled={activeBatch.current?.has(f)} onClick={() => setFiles((fs) => fs.filter((x) => x !== f))} aria-label="Remove">
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="bar">
          <button className="icon attach" onClick={() => picker.current.click()} aria-label="Attach">
            <ClipIcon />
          </button>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <textarea
            ref={box}
            rows={1}
            maxLength={MAX_TEXT_LENGTH}
            placeholder="write something cute ♡"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                addFiles(e.clipboardData.files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button
            className="icon send"
            onClick={send}
            disabled={(!text.trim() || !!pendingText) && (!files.length || uploading)}
            aria-label="Send"
          >
            <SendIcon />
          </button>
        </div>
      </div>
    </div>
  );
}

const Message = memo(function Message({ it }) {
  const [copied, setCopied] = useState(false);
  const kind = it.kind === 'text' ? 'text' : kindOf(it.name);
  const t = tone(it.id);
  const downloadText = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([it.text], { type: 'text/plain;charset=utf-8' }));
    a.download = 'message.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="msg" tabIndex={0}>
      {kind === 'text' && <div className={`bubble ${t}`}>{it.text}</div>}
      {kind === 'image' && (
        <a className="media-link" href={it.url} target="_blank" rel="noreferrer">
          <img className="media" src={it.url} alt={it.name} loading="lazy" />
        </a>
      )}
      {kind === 'video' && <video className="media" src={it.url} controls preload="metadata" />}
      {kind === 'audio' && (
        <div className={`bubble ${t}`}>
          <audio src={it.url} controls preload="none" />
        </div>
      )}
      {kind === 'file' && (
        <a className={`bubble file ${t}`} href={it.url} target="_blank" rel="noreferrer">
          <span className="ext">{extLabel(it.name)}</span>
          <span className="fname">{it.name}</span>
        </a>
      )}

      <div className="meta">
        <span className="when">{fmtTime(it.time)}</span>
        {kind === 'text' ? (
          <button
            onClick={() => {
              navigator.clipboard.writeText(it.text);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? 'copied ♡' : 'copy'}
          </button>
        ) : (
          <a href={it.url} target="_blank" rel="noreferrer">
            view
          </a>
        )}
        {kind === 'text' ? <button onClick={downloadText}>download</button> : <a href={it.downloadUrl}>download</a>}
      </div>
    </div>
  );
});
