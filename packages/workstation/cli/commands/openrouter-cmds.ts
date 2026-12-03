import type { GlobalOpts } from '../lib/cli-opts';
import { resolveModelCatalog } from '../lib/models';
import { currentPlatform } from '@crvouga/homelab/src/platform';
import {
  muted,
  printJson,
  resolveOutputMode,
  section,
} from '../lib/output-and-theme';

export async function cmdOpenRouterStatus(opts: GlobalOpts): Promise<void> {
  const platform = currentPlatform();
  const mode = resolveOutputMode(opts.json);
  const catalog = await resolveModelCatalog(platform);
  const payload = {
    catalog: {
      source: catalog.source,
      count: catalog.models.length,
      cachePath: `${platform.cacheDir()}/ws-models.json`,
    },
  };
  if (mode === 'json') {
    printJson({ ok: true, ...payload });
    return;
  }
  section('OpenRouter', `catalog ${catalog.source}`);
  console.log(
    `  catalog: ${muted(`${catalog.models.length} models via ${catalog.source}`)}`
  );
  console.log(`  cache: ${muted(payload.catalog.cachePath)}`);
}

type ModelsOpts = GlobalOpts & {
  refresh?: boolean | undefined;
  query?: string | undefined;
  limit?: number | undefined;
};

export async function cmdOpenRouterModels(opts: ModelsOpts): Promise<void> {
  const platform = currentPlatform();
  const mode = resolveOutputMode(opts.json);
  const catalog = await resolveModelCatalog(platform, {
    refresh: opts.refresh,
  });
  const q = (opts.query ?? '').trim().toLowerCase();
  const filtered =
    q.length === 0
      ? catalog.models
      : catalog.models.filter((m) =>
          `${m.name} ${m.id}`.toLowerCase().includes(q)
        );
  const limit = opts.limit ?? 50;
  const shown = filtered.slice(0, limit);
  if (mode === 'json') {
    printJson({
      ok: true,
      source: catalog.source,
      total: catalog.models.length,
      shown: shown.length,
      models: shown,
    });
    return;
  }
  section(
    'OpenRouter models',
    `${filtered.length} match(es) via ${catalog.source}`
  );
  for (const m of shown) console.log(`  ${m.id} ${muted(`· ${m.name}`)}`);
  if (filtered.length > shown.length) {
    console.log(
      `  ${muted(`…and ${filtered.length - shown.length} more (use --limit / --query)`)}`
    );
  }
}
