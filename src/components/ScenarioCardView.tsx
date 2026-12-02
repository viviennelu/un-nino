import React, { useEffect, useState } from 'react';
import { CheckSquare, Film, Square } from 'lucide-react';
import { CardType, ScenarioCard } from '../types/simulation';

interface ScenarioCardViewProps {
  card: ScenarioCard;
  interactive?: boolean;
  checkedItemIds?: string[];
  onToggleChecklistItem?: (cardId: string, itemId: string) => void;
  onAcknowledge?: (cardId: string) => void;
  onCompleteObjective?: (cardId: string) => void;
  statusHint?: string;
  isIncomingPopup?: boolean;
  isQueuedPreview?: boolean;
}

export const CARD_TYPE_KICKER: Record<CardType, string> = {
  action: 'Action Required',
  breaking_news: 'Breaking News',
  hazard: 'Weather Alert',
  informational: 'Information Update',
};

function getCardAppearance(card: ScenarioCard) {
  if (card.type === 'action') {
    return {
      surface: 'border-amber-500/45 bg-[#12141C]',
      kicker: 'text-amber-400',
      button:
        'bg-amber-500 text-slate-950 hover:bg-amber-400 focus-visible:ring-amber-300',
    };
  }
  if (card.type === 'breaking_news' || card.priority === 'critical') {
    return {
      surface: 'border-red-500/50 bg-[#151016]',
      kicker: 'text-red-400',
      button:
        'bg-slate-100 text-slate-950 hover:bg-white focus-visible:ring-red-400',
    };
  }
  if (card.type === 'hazard') {
    return {
      surface: 'border-amber-500/40 bg-[#14141B]',
      kicker: 'text-amber-400',
      button:
        'bg-slate-100 text-slate-950 hover:bg-white focus-visible:ring-amber-400',
    };
  }
  return {
    surface: 'border-slate-700/80 bg-[#101622]',
    kicker: 'text-slate-300',
    button:
      'bg-slate-100 text-slate-950 hover:bg-white focus-visible:ring-slate-300',
  };
}

export const ScenarioCardView: React.FC<ScenarioCardViewProps> = ({
  card,
  interactive = false,
  checkedItemIds = [],
  onToggleChecklistItem,
  onAcknowledge,
  onCompleteObjective,
  statusHint,
  isIncomingPopup = false,
  isQueuedPreview = false,
}) => {
  const [mediaError, setMediaError] = useState(false);

  useEffect(() => {
    setMediaError(false);
  }, [card.id, card.mediaUrl, card.mediaType]);

  const appearance = getCardAppearance(card);
  const isAction = card.type === 'action';
  const checklistItems = card.checklistItems ?? [];
  const hasChecklist = isAction && Boolean(card.checklistEnabled) && checklistItems.length > 0;
  const checkedCount = hasChecklist
    ? checklistItems.filter((item) => checkedItemIds.includes(item.id)).length
    : 0;
  const hasMedia = card.mediaType !== 'none' && Boolean(card.mediaUrl?.trim());

  const surfaceClasses = isIncomingPopup
    ? `${appearance.surface} shadow-2xl ring-2 ring-amber-400/55`
    : isQueuedPreview
    ? 'border-slate-700/80 bg-[#0E131D]'
    : appearance.surface;

  return (
    <article
      className={`mx-auto w-full rounded-lg border p-6 sm:p-8 transition-colors ${
        hasMedia ? 'max-w-4xl' : 'max-w-2xl'
      } ${surfaceClasses}`}
    >
      <div className={hasMedia ? 'grid gap-7 md:grid-cols-12 md:items-center' : ''}>
        <div className={hasMedia ? 'md:col-span-7' : ''}>
          {/* Unboxed category kicker */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold tracking-wider uppercase">
              <span className={appearance.kicker}>{CARD_TYPE_KICKER[card.type]}</span>
              {statusHint && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-300 font-medium">{statusHint}</span>
                </>
              )}
            </div>

            {hasChecklist && (
              <span className="font-mono-tabular text-xs sm:text-sm font-medium text-slate-300">
                {checkedCount}/{checklistItems.length} items
              </span>
            )}
          </div>

          {/* Concise Title */}
          <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
            {card.title || 'Untitled Scenario'}
          </h2>

          {/* Single brief supporting sentence */}
          <p className="mt-2.5 text-lg sm:text-xl leading-relaxed text-slate-200">
            {card.description || 'Follow facilitator instructions.'}
          </p>

          {/* Optional Interactive Checklist for Action Cards */}
          {hasChecklist && (
            <ul className="mt-5 divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#0B0F17]">
              {checklistItems.map((item) => {
                const isChecked = checkedItemIds.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={!interactive}
                      onClick={() => onToggleChecklistItem?.(card.id, item.id)}
                      className={`flex min-h-[44px] w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors ${
                        interactive ? 'hover:bg-slate-800/40 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      {isChecked ? (
                        <CheckSquare
                          className="h-5 w-5 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="h-5 w-5 shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`text-base transition-colors ${
                          isChecked ? 'text-slate-400 line-through' : 'text-slate-100 font-medium'
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Primary Button (hidden during transient 2.5s incoming popup so older card stays primary) */}
          {interactive && !isIncomingPopup && (
            <div className="mt-6">
              {isAction ? (
                <button
                  type="button"
                  onClick={() => onCompleteObjective?.(card.id)}
                  className={`inline-flex min-h-[48px] items-center justify-center rounded-lg px-7 py-3 text-sm sm:text-base font-semibold tracking-wide uppercase transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${appearance.button}`}
                >
                  Objective Complete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onAcknowledge?.(card.id)}
                  className={`inline-flex min-h-[48px] items-center justify-center rounded-lg px-7 py-3 text-sm sm:text-base font-semibold tracking-wide uppercase transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${appearance.button}`}
                >
                  Acknowledge
                </button>
              )}
            </div>
          )}
        </div>

        {/* Optional Media */}
        {hasMedia && (
          <div className="md:col-span-5">
            <div className="overflow-hidden rounded-md border border-slate-800 bg-[#090D14]">
              {card.mediaType === 'image' && !mediaError && (
                <img
                  src={card.mediaUrl}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  onError={() => setMediaError(true)}
                  className="aspect-video w-full object-cover"
                />
              )}

              {card.mediaType === 'video' && !mediaError && (
                <video
                  key={card.mediaUrl}
                  src={card.mediaUrl}
                  controls
                  autoPlay
                  muted
                  playsInline
                  onError={() => setMediaError(true)}
                  className="aspect-video w-full bg-black object-cover"
                />
              )}

              {mediaError && (
                <div className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 bg-[#0D131E] px-4 text-center">
                  <Film className="h-6 w-6 text-slate-500" aria-hidden="true" />
                  <p className="text-xs font-medium text-slate-400">
                    Media unavailable — follow dispatch text
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
