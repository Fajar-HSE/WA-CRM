'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, HelpCircle, Loader2, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface Gap {
  id: string;
  question: string;
  excerpt_count: number;
  occurrences: number;
  last_seen_at: string;
}

/** Questions the auto-reply bot handed to a human because the KB had no answer. */
export function AiKbGapsCard() {
  const t = useTranslations('Settings.aiConfig.kbGaps');
  const locale = useLocale();
  const [gaps, setGaps] = useState<Gap[] | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch('/api/ai/kb-gaps?status=open', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error('load');
        if (alive) {
          setGaps(json.gaps as Gap[]);
          setError(false);
        }
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  async function act(id: string, init: RequestInit) {
    try {
      const res = await fetch(`/api/ai/kb-gaps/${id}`, {
        ...init,
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error('act');
      setTick((n) => n + 1);
    } catch {
      toast.error(t('actionFailed'));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <HelpCircle className="h-4 w-4 text-primary" /> {t('title')}
          {gaps && gaps.length > 0 ? (
            <span className="text-xs font-normal text-muted-foreground">({gaps.length})</span>
          ) : null}
        </CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-sm text-destructive">{t('loadFailed')}</p>
        ) : gaps === null ? (
          <div className="flex items-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t('loading')}
          </div>
        ) : gaps.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <ul className="space-y-2">
            {gaps.map((g) => (
              <li key={g.id} className="rounded-lg border border-border p-3 text-sm">
                <p className="break-words text-foreground">{g.question}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('meta', {
                    count: g.occurrences,
                    excerpts: g.excerpt_count,
                    when: new Date(g.last_seen_at).toLocaleDateString(locale, { dateStyle: 'medium' }),
                  })}
                </p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => act(g.id, { method: 'PATCH', body: JSON.stringify({ resolved: true }) })}>
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> {t('done')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => act(g.id, { method: 'DELETE' })}>
                    <Trash2 className="mr-1.5 h-4 w-4" /> {t('delete')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
