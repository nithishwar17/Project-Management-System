import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader, CornerDownLeft, Eye } from 'lucide-react';
import api from '../services/api';

interface SearchResult {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  dueDate: string | null;
  columnId: string;
  columnName: string;
  projectId: string;
  projectName: string;
  projectEmoji: string;
}

interface SearchPaletteProps {
  onClose: () => void;
}

export const SearchPalette: React.FC<SearchPaletteProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const navigate = useNavigate();
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Esc to close, Arrow keys to navigate
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (results[selectedIndex]) {
          handleSelect(results[selectedIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [results, selectedIndex]);

  // Click outside to close
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [onClose]);

  // Auto-focus on input
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Debounced search query
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get(`/search?q=${encodeURIComponent(query)}`);
        setResults(res.data);
        setSelectedIndex(0);
      } catch (err) {
        console.error('Search query error:', err);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [query]);

  const handleSelect = (item: SearchResult) => {
    navigate(`/projects/${item.projectId}?task=${item.id}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-start justify-center pt-24 px-4 font-mono text-xs">
      <div
        ref={modalRef}
        className="w-full max-w-lg bg-card border border-border shadow-[8px_8px_0px_0px_rgba(124,111,255,0.2)] overflow-hidden"
      >
        {/* Search Input bar */}
        <div className="flex items-center px-4 py-3 border-b border-border bg-bg/50 gap-3">
          <Search className="w-4 h-4 text-muted/60" />
          <input
            ref={inputRef}
            type="text"
            className="flex-1 bg-transparent text-primary outline-none placeholder-muted/60"
            placeholder="Search tasks by title, body, label..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {loading && <Loader className="w-3.5 h-3.5 text-accent animate-spin" />}
          <button
            onClick={onClose}
            className="text-[10px] bg-bg hover:bg-card border border-border px-1.5 py-0.5 text-muted hover:text-primary"
          >
            ESC
          </button>
        </div>

        {/* Search Results list */}
        <div className="max-h-80 overflow-y-auto divide-y divide-border">
          {query.trim() === '' ? (
            <div className="p-8 text-center text-muted select-none">
              Type to start searching...
            </div>
          ) : results.length === 0 && !loading ? (
            <div className="p-8 text-center text-muted select-none">
              No matching tasks found.
            </div>
          ) : (
            results.map((r, idx) => (
              <div
                key={r.id}
                onClick={() => handleSelect(r)}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`p-3.5 flex items-center justify-between cursor-pointer transition-colors ${
                  idx === selectedIndex ? 'bg-accent/10 border-l-2 border-l-accent' : 'bg-transparent border-l-2 border-l-transparent'
                }`}
              >
                <div className="min-w-0 pr-4">
                  <div className="flex items-center gap-2 mb-1 text-[10px] text-muted">
                    <span>{r.projectEmoji}</span>
                    <span className="font-bold uppercase tracking-wider">{r.projectName}</span>
                    <span>/</span>
                    <span className="uppercase tracking-wider">{r.columnName}</span>
                  </div>
                  <h4 className="text-primary font-bold truncate">{r.title}</h4>
                  {r.description && (
                    <p className="text-[10px] text-muted truncate mt-0.5">
                      {r.description.replace(/[#*`_~]/g, '')}
                    </p>
                  )}
                </div>
                
                {idx === selectedIndex && (
                  <div className="flex items-center gap-2 text-accent text-[9px] shrink-0 font-bold bg-accent/5 border border-accent/20 px-1.5 py-0.5">
                    <span>VIEW</span>
                    <CornerDownLeft className="w-3 h-3" />
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Keyboard instructions footer */}
        <div className="p-2.5 border-t border-border bg-bg/30 text-[9px] text-muted/60 flex justify-between tracking-wide select-none">
          <div>
            Use <kbd className="bg-bg border border-border px-1">↑</kbd> <kbd className="bg-bg border border-border px-1">↓</kbd> to navigate
          </div>
          <div>
            Press <kbd className="bg-bg border border-border px-1">Enter</kbd> to select
          </div>
        </div>
      </div>
    </div>
  );
};
export default SearchPalette;
