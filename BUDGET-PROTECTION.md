# SAGA MEDIA AI — proteção obrigatória de orçamento

Política: R$ 0,00. O código adota bloqueio por padrão (fail closed): sem telemetria ou bindings, não há upload nem processamento.

## Limites internos
- R2 temporário: **1 GB (1.000.000.000 bytes)** de ocupação ativa; objetos com prefixo `media/` expiram após 24 horas.
- Arquivo individual: 250 MiB.
- R2 Classe A: 10.000 operações/mês no medidor da aplicação.
- R2 Classe B: 100.000 operações/mês; operações de leitura/download ainda não estão habilitadas.
- API: 5.000 requisições/mês.
- Uploads: 500/mês.
- Sem fallback para fornecedor pago, upgrade, billing ou serviço alternativo pago.

## Estado de segurança
Os endpoints recusam uploads se qualquer binding obrigatório estiver ausente ou se o medidor D1 falhar. O R2 aplica uma regra de ciclo de vida que expira objetos `media/` após 86.400 segundos; a exclusão efetiva é processada pelo serviço de lifecycle, não necessariamente no segundo exato em que completa 24 horas. O endpoint reserva duas operações Classe A (listagem + gravação) antes de acessar R2; depois confere o bucket e reserva espaço de forma atômica no D1 antes de gravar. O tamanho real do fluxo é contado no servidor e comparado ao tamanho declarado. Em caso de erro/ambiguidade, bloqueia e mantém as reservas consumidas.

**Limitação importante:** os medidores cobrem operações feitas por esta aplicação. Eles não conseguem impedir nem contabilizar ações feitas diretamente no painel Cloudflare ou por outras aplicações que usem a mesma conta/bucket. O bucket deve ser exclusivo da SAGA e o consumo global da conta ainda precisa ser conferido no painel Cloudflare.

## Bindings já criados
- R2 bucket binding: MEDIA_BUCKET → saga-media-ai-assets.
- D1 database binding: BUDGET_DB → saga-media-ai-budget.
- D1 tabela saga_budget criada.
- Configuração Pages production e preview definida com fail_open=false.

## Ainda falta
- Fazer novo deploy para aplicar os bindings ao runtime.
- Validar /api/health e testar bloqueios sem fazer upload de mídia real.

A interface não exige token manual. Os endpoints ficam públicos; o medidor D1, o limite de 1 GB e o teto por arquivo continuam bloqueando operações acima dos limites. Isso não protege contra todo abuso externo, portanto o bucket deve ser exclusivo deste projeto.

## Ainda não habilitado
Geração por IA, transcrição, clonagem de voz, renderização FFmpeg, downloads e publicação permanecem desativados até cada serviço ter limite próprio mensurável, teto preventivo e confirmação de que cabe na franquia gratuita. Nenhum vídeo é publicado sem aprovação explícita.


## Referência vocal
A interface permite gravar, ouvir e enviar uma amostra de voz ao espaço temporário. O áudio também expira após 24 horas; clonagem/replicação depende de um motor compatível escolhido explicitamente pelo usuário e ainda não está implementada.
