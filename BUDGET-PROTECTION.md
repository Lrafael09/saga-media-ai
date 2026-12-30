# SAGA MEDIA AI — proteção obrigatória de orçamento

A política do projeto é R$ 0,00. O código adota bloqueio por padrão (*fail closed*): sem telemetria, bindings ou autorização, não há upload nem processamento.

## Limites internos

- R2: **1 GiB (1.073.741.824 bytes)** de armazenamento total. É um teto interno, não a franquia Cloudflare.
- Arquivo individual: 250 MiB.
- R2 Classe A: 10.000 operações/mês no medidor da aplicação.
- R2 Classe B: 100.000 operações/mês no medidor da aplicação; operações de leitura ainda não estão habilitadas.
- API: 5.000 requisições/mês no medidor da aplicação.
- Uploads: 500/mês.
- Sem fallback para fornecedor pago, upgrade, billing ou serviço alternativo pago.

## Estado de segurança

Os endpoints recusam uploads se qualquer binding obrigatório estiver ausente ou se o medidor D1 falhar. A função de upload confere o conteúdo do bucket e faz reserva atômica no D1 antes de gravar no R2. Em caso de erro/ambiguidade, bloqueia.

**Importante:** esses medidores cobrem operações feitas por esta aplicação. Eles não conseguem impedir nem contabilizar ações feitas diretamente no painel Cloudflare ou por outras aplicações que usem a mesma conta/bucket. O consumo total da conta ainda precisa ser conferido no painel Cloudflare; para proteção completa, não reutilize o bucket com outros sistemas e mantenha alertas/limites disponíveis na conta.

## Bindings necessários no Cloudflare Pages

- R2 bucket binding: `MEDIA_BUCKET` → bucket dedicado da SAGA.
- D1 database binding: `BUDGET_DB` → banco com `migrations/0001_saga_budget.sql` aplicado.
- Secret: `SAGA_UPLOAD_TOKEN` → token aleatório forte, configurado como secret (nunca em código ou variável pública).

Enquanto esses três itens não estiverem presentes, `/api/health` informa bloqueado e `/api/upload` recusa qualquer gravação. Não habilitar uploads até confirmar os três.

## Ainda não habilitado

Geração por IA, transcrição, clonagem de voz, renderização FFmpeg, downloads e publicação continuam desativados até cada serviço ter limite próprio mensurável, teto preventivo e confirmação de que cabe na franquia gratuita. Nenhum vídeo é publicado sem aprovação explícita do Lucas.
