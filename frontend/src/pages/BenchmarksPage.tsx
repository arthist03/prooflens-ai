import { BarChart3, CheckCircle2, Database, FlaskConical, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { StatusBanner } from '../components/ui/StatusBanner';
import { fetchBenchmarksFromApi } from '../services/apiClient';

interface BenchmarkExperiment {
  experiment: string;
  model_type: string;
  train_ms: number;
  inference_ms_total: number;
  macro_f1: number;
  roc_auc: number;
  pr_auc?: number;
  brier_score: number;
  ece?: number;
  auto_accept_coverage?: number;
  selective_accuracy?: number;
  incorrect_acceptance_rate?: number;
  onnx_size_kb?: number;
  max_pytorch_onnx_diff?: number;
  deploy_verdict?: string;
}

interface BenchmarkPayload {
  schema_version?: string;
  generated_at?: string;
  source?: string;
  cache_status?: string;
  research_question?: string;
  environment?: { python?: string; platform?: string };
  dataset?: {
    dataset_version?: string;
    seed?: number;
    total_documents?: number;
    merchant_templates?: number;
    splits?: { train?: number; val?: number; test?: number };
    positive_rate?: number;
    checksum_sha256?: string;
  } | null;
  experiments: BenchmarkExperiment[];
  limitations?: string[];
}

export function BenchmarksPage() {
  const [data, setData] = useState<BenchmarkPayload | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const apiRes = await fetchBenchmarksFromApi();
      if (active && apiRes && Array.isArray(apiRes.experiments) && apiRes.experiments.length > 0) {
        setData({
          source: apiRes.source,
          cache_status: apiRes.cache_status,
          dataset: (apiRes.dataset ?? null) as BenchmarkPayload['dataset'],
          experiments: apiRes.experiments as unknown as BenchmarkExperiment[],
        });
        setSourceLabel(
          `Mode B API (${apiRes.source}${apiRes.cache_status ? ` · ${apiRes.cache_status}` : ''})`,
        );
        return;
      }

      try {
        const res = await fetch('/benchmarks/latest.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as BenchmarkPayload;
        if (active) {
          setData(json);
          setSourceLabel('Mode A static evaluation artifact (/benchmarks/latest.json)');
        }
      } catch {
        if (active) {
          setError(
            'No recorded benchmark artifact was found yet. Run benchmarks/experiments/run_benchmarks.py to populate verified metrics.',
          );
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const cnnRow = data?.experiments.find((e) => e.model_type === 'pytorch_cnn_onnx');

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 pt-2">
        <h1 className="m-0 text-3xl font-semibold [text-wrap:balance]">
          Public evaluation benchmarks
        </h1>
        <p className="m-0 max-w-[740px] text-sm text-text-secondary [text-wrap:pretty]">
          Reproducible experiments measured on merchant-disjoint held-out test splits. Every table below is populated directly from recorded benchmark outputs - zero placeholder numbers.
        </p>
      </section>

      {error ? (
        <StatusBanner tone="warning" title="Benchmark artifact unavailable">
          {error}
        </StatusBanner>
      ) : null}

      {data ? (
        <>
          <StatusBanner tone="info" title="Data source & research question">
            <div className="flex flex-col gap-1 text-xs">
              <div>
                <strong>Loaded from:</strong> {sourceLabel}
                {data.generated_at ? ` · Recorded ${data.generated_at.slice(0, 19)}Z` : ''}
              </div>
              {data.research_question ? <div>{data.research_question}</div> : null}
            </div>
          </StatusBanner>

          {data.dataset ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <Card className="p-3">
                <div className="text-text-secondary flex items-center gap-1">
                  <Database className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Corpus version</span>
                </div>
                <div className="mt-1 font-mono font-semibold">
                  {data.dataset.dataset_version ?? 'N/A'}
                </div>
              </Card>
              <Card className="p-3">
                <div className="text-text-secondary">Disjoint templates</div>
                <div className="mt-1 font-mono font-semibold tabular-nums">
                  {data.dataset.merchant_templates ?? 0} vendors · {data.dataset.total_documents ?? 0} docs
                </div>
              </Card>
              <Card className="p-3">
                <div className="text-text-secondary">Train / Val / Test</div>
                <div className="mt-1 font-mono font-semibold tabular-nums">
                  {data.dataset.splits?.train ?? 0} / {data.dataset.splits?.val ?? 0} / {data.dataset.splits?.test ?? 0}
                </div>
              </Card>
              <Card className="p-3">
                <div className="text-text-secondary">Seed & checksum</div>
                <div className="mt-1 font-mono font-semibold tabular-nums">
                  {data.dataset.seed ?? '-'} · {data.dataset.checksum_sha256 ?? '-'}
                </div>
              </Card>
            </div>
          ) : null}

          <Card data-tour-id="tour-benchmarks-table" className="p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="m-0 text-base font-semibold">
                Held-out model & ablation comparison
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-border text-text-secondary">
                    <th className="py-2 pr-3 font-sans">Experiment</th>
                    <th className="py-2 pr-3">Macro F1</th>
                    <th className="py-2 pr-3">ROC-AUC</th>
                    <th className="py-2 pr-3">Brier ↓</th>
                    <th className="py-2 pr-3">ECE ↓</th>
                    <th className="py-2 pr-3">Selective Acc</th>
                    <th className="py-2 pr-3">Err Accept ↓</th>
                    <th className="py-2">Infer (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.experiments.map((exp) => (
                    <tr key={exp.model_type} className="border-b border-border">
                      <td className="py-2 pr-3 font-sans font-medium text-text-primary">
                        {exp.experiment}
                      </td>
                      <td className="py-2 pr-3">{exp.macro_f1.toFixed(4)}</td>
                      <td className="py-2 pr-3">{exp.roc_auc.toFixed(4)}</td>
                      <td className="py-2 pr-3">{exp.brier_score.toFixed(4)}</td>
                      <td className="py-2 pr-3">{exp.ece !== undefined ? exp.ece.toFixed(4) : '-'}</td>
                      <td className="py-2 pr-3 text-success font-semibold">
                        {exp.selective_accuracy !== undefined
                          ? `${(exp.selective_accuracy * 100).toFixed(1)}%`
                          : '-'}
                      </td>
                      <td className="py-2 pr-3">
                        {exp.incorrect_acceptance_rate !== undefined
                          ? `${(exp.incorrect_acceptance_rate * 100).toFixed(1)}%`
                          : '-'}
                      </td>
                      <td className="py-2">{exp.inference_ms_total.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {cnnRow ? (
            <Card className="p-4 flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FlaskConical className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Deep Learning (PyTorch CNN → ONNX Runtime) Engineering Verdict</span>
              </div>
              <p className="m-0 text-text-secondary">
                Exported ONNX size: <strong className="font-mono">{cnnRow.onnx_size_kb} KB</strong> · Max PyTorch vs ONNX Runtime logit parity diff: <strong className="font-mono">{cnnRow.max_pytorch_onnx_diff}</strong>
              </p>
              <p className="m-0 text-text-primary">
                <CheckCircle2 className="inline h-3.5 w-3.5 text-success mr-1" aria-hidden="true" />
                {cnnRow.deploy_verdict}
              </p>
            </Card>
          ) : null}

          {data.limitations && data.limitations.length > 0 ? (
            <Card className="p-4 flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Info className="h-4 w-4 text-warning" aria-hidden="true" />
                <span>Methodology & Known Limitations</span>
              </div>
              <ul className="m-0 pl-4 flex flex-col gap-1 text-text-secondary">
                {data.limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </Card>
          ) : null}
        </>
      ) : !error ? (
        <Card className="p-6 text-xs text-text-secondary">Loading verified evaluation metrics...</Card>
      ) : null}
    </div>
  );
}
