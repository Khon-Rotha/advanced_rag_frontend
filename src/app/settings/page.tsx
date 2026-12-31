"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton, Switch } from "@/components/ui/primitives";
import { ErrorState, PageHeader } from "@/components/shared/states";
import { useRagConfig, useUpdateRagConfig } from "@/hooks/use-retrieval";
import type { RetrievalStrategyName } from "@/lib/api/types";

const ragConfigSchema = z
  .object({
    default_retrieval_strategy: z.enum([
      "basic",
      "vector",
      "keyword",
      "hybrid",
      "hybrid_rerank",
      "hyde",
      "multi_hop",
      "iterative",
      "auto",
    ]),
    vector_top_k: z.coerce.number().int().min(1).max(100),
    keyword_top_k: z.coerce.number().int().min(1).max(100),
    hybrid_vector_weight: z.coerce.number().min(0).max(1),
    hybrid_keyword_weight: z.coerce.number().min(0).max(1),
    rrf_k: z.coerce.number().int().min(1).max(500),
    rerank_top_k: z.coerce.number().int().min(1).max(50),
    reranker_model: z.string().min(1),
    enable_query_rewriting: z.boolean(),
    enable_query_expansion: z.boolean(),
    enable_hyde: z.boolean(),
    enable_multi_hop: z.boolean(),
    enable_iterative_retrieval: z.boolean(),
    enable_reranking: z.boolean(),
    enable_contextual_retrieval: z.boolean(),
    enable_auto_routing: z.boolean(),
    max_retrieval_hops: z.coerce.number().int().min(1).max(10),
    max_iterative_steps: z.coerce.number().int().min(1).max(5),
    max_context_tokens: z.coerce.number().int().min(256).max(128000),
    chunk_size: z.coerce.number().int().min(100).max(8000),
    chunk_overlap: z.coerce.number().int().min(0).max(4000),
    llm_temperature: z.coerce.number().min(0).max(2),
  })
  .refine((d) => d.chunk_overlap < d.chunk_size, {
    message: "Chunk overlap must be strictly less than chunk size",
    path: ["chunk_overlap"],
  })
  .refine((d) => d.hybrid_vector_weight + d.hybrid_keyword_weight > 0, {
    message: "Sum of vector and keyword weights must be greater than 0",
    path: ["hybrid_vector_weight"],
  });

type RagConfigFormValues = z.infer<typeof ragConfigSchema>;

const TOGGLE_FIELDS: { name: keyof RagConfigFormValues; label: string; desc: string }[] = [
  {
    name: "enable_auto_routing",
    label: "Auto Query Routing",
    desc: "Select strategy dynamically via QueryRouter policy",
  },
  {
    name: "enable_query_rewriting",
    label: "Query Rewriting",
    desc: "Resolve follow-up pronouns using conversation history",
  },
  {
    name: "enable_query_expansion",
    label: "Query Expansion",
    desc: "Append LLM-generated domain synonyms before retrieval",
  },
  {
    name: "enable_reranking",
    label: "Cross-Encoder Reranking",
    desc: "Score top candidates with Cross-Encoder before context assembly",
  },
  {
    name: "enable_hyde",
    label: "HyDE Routing",
    desc: "Route conceptual questions through Hypothetical Document Embeddings",
  },
  {
    name: "enable_multi_hop",
    label: "Multi-hop Retrieval",
    desc: "Enable query decomposition and bounded gap-filling hops",
  },
  {
    name: "enable_iterative_retrieval",
    label: "Iterative Retrieval",
    desc: "Enable iterative search refinement for long investigative queries",
  },
  {
    name: "enable_contextual_retrieval",
    label: "Contextual Retrieval (Ingestion)",
    desc: "Generate document-level prefixes for newly indexed chunks",
  },
];

export default function SettingsPage() {
  const configQuery = useRagConfig();
  const updateMutation = useUpdateRagConfig();

  const form = useForm<RagConfigFormValues>({
    resolver: zodResolver(ragConfigSchema),
  });

  React.useEffect(() => {
    if (configQuery.data) {
      form.reset(configQuery.data);
    }
  }, [configQuery.data, form]);

  const onSubmit = (values: RagConfigFormValues) => {
    updateMutation.mutate({
      ...values,
      default_retrieval_strategy: values.default_retrieval_strategy as RetrievalStrategyName,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="RAG Runtime Settings"
        description="Live configuration synced with GET and PATCH /api/v1/rag/config without restarting FastAPI."
      />

      {configQuery.isError ? (
        <ErrorState
          title="Failed to load runtime configuration"
          message={configQuery.error.message}
          onRetry={() => configQuery.refetch()}
        />
      ) : configQuery.isLoading || !configQuery.data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Strategy Toggles */}
          <Card>
            <CardHeader>
              <CardTitle>Feature Toggles</CardTitle>
              <CardDescription>Control which Advanced RAG techniques are active</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {TOGGLE_FIELDS.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--slate-primary)]">
                      {item.label}
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)]">{item.desc}</div>
                  </div>
                  <Controller
                    control={form.control}
                    name={item.name as "enable_hyde"}
                    render={({ field }) => (
                      <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} />
                    )}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Retrieval & Chunking Parameters */}
          <Card>
            <CardHeader>
              <CardTitle>Retrieval, Reranking &amp; Chunking Parameters</CardTitle>
              <CardDescription>Validated with Zod client-side and Pydantic server-side</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Default Strategy</label>
                <select
                  {...form.register("default_retrieval_strategy")}
                  className="h-9 w-full rounded-lg border border-[var(--input)] bg-[var(--card)] px-2.5 text-sm"
                >
                  <option value="hybrid">hybrid</option>
                  <option value="basic">basic</option>
                  <option value="keyword">keyword</option>
                  <option value="hybrid_rerank">hybrid_rerank</option>
                  <option value="hyde">hyde</option>
                  <option value="multi_hop">multi_hop</option>
                  <option value="iterative">iterative</option>
                  <option value="auto">auto</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Vector Top-K</label>
                <Input type="number" {...form.register("vector_top_k")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Keyword Top-K</label>
                <Input type="number" {...form.register("keyword_top_k")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Hybrid Vector Weight</label>
                <Input type="number" step="0.05" {...form.register("hybrid_vector_weight")} />
                {form.formState.errors.hybrid_vector_weight ? (
                  <p className="mt-1 text-xs text-[var(--destructive)]">
                    {form.formState.errors.hybrid_vector_weight.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Hybrid Keyword Weight</label>
                <Input type="number" step="0.05" {...form.register("hybrid_keyword_weight")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">RRF Smoothing Constant (k)</label>
                <Input type="number" {...form.register("rrf_k")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Rerank Top-K</label>
                <Input type="number" {...form.register("rerank_top_k")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Max Retrieval Hops</label>
                <Input type="number" {...form.register("max_retrieval_hops")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Max Context Tokens</label>
                <Input type="number" {...form.register("max_context_tokens")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Chunk Size (chars)</label>
                <Input type="number" {...form.register("chunk_size")} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Chunk Overlap (chars)</label>
                <Input type="number" {...form.register("chunk_overlap")} />
                {form.formState.errors.chunk_overlap ? (
                  <p className="mt-1 text-xs text-[var(--destructive)]">
                    {form.formState.errors.chunk_overlap.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">LLM Temperature</label>
                <Input type="number" step="0.05" {...form.register("llm_temperature")} />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-medium">Cross-Encoder Model ID</label>
                <Input {...form.register("reranker_model")} />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={updateMutation.isPending}>
              <Save className="h-4 w-4" />
              {updateMutation.isPending ? "Saving…" : "Save Configuration"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
