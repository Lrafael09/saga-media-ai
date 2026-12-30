# SAGA MEDIA AI

Central de produção de conteúdo com IA: recebe vídeos, fotos e referências, organiza materiais, planeja edições, renderiza versões para TikTok/Reels e entrega tudo para revisão humana.

## Regras inegociáveis

- Custo recorrente obrigatório: R$ 0. Não habilitar plano pago, upgrade ou billing sem autorização explícita.
- Armazenamento temporário R2 limitado internamente a **1 GB (1.000.000.000 bytes)**; objetos sob `media/` expiram após 24 horas.
- Bloquear uploads ao atingir o limite interno; bloquear também quando a medição estiver indisponível ou incerta.
- Limites internos iniciais: Classe A 10.000/mês; Classe B 100.000/mês; API 5.000 requisições/mês; 500 uploads/mês; arquivo individual 250 MiB.
- Não depender do computador pessoal do usuário.
- Autonomia criativa com prompts, correções e refações, subordinada ao guardião de orçamento.
- Nenhum vídeo é publicado automaticamente: toda entrega exige aprovação explícita do usuário.
- Quatro entregas planejadas por dia: 12:00, 15:00, 18:00 e 21:00 (America/Sao_Paulo).
- Aceitar vídeos verticais/horizontais, fotos, áudio e referências.
- Adaptar horizontal para mobile sem esticar: reenquadramento, fundo desfocado ou composição vertical.
- Materiais de entrada são temporários e expiram após 24 horas; entregas finais precisam ser salvas/exportadas pelo usuário antes da expiração.
- Exportar para redes sociais sem recompressões desnecessárias.

## Estado implementado nesta etapa

- API de saúde com comportamento fail closed.
- Endpoint de upload temporário com teto de 1 GB, teto individual de 250 MiB, reconciliação do espaço ocupado, reserva no D1 e limites internos de operações, requisições e uploads.
- Regra de ciclo de vida do R2 configurada para excluir automaticamente objetos `media/` após 24 horas; uploads multipart incompletos continuam com regra de aborto após 7 dias.
- Interface com painel do formigueiro, status do guardião, medidor de orçamento e bloqueio de upload enquanto os limites não estiverem confirmados.
- Migração D1 em migrations/0001_saga_budget.sql.
- Detalhes e limitações em BUDGET-PROTECTION.md.

## Configuração necessária antes de habilitar uploads

No Cloudflare Pages, configurar:
1. R2 binding MEDIA_BUCKET para um bucket exclusivo da SAGA, com expiração automática de objetos `media/` após 24 horas.
2. D1 binding BUDGET_DB e aplicar migrations/0001_saga_budget.sql.

Quando os bindings R2 e D1 estiverem disponíveis no runtime, o medidor verifica automaticamente os limites. Não é necessário cadastrar token ou variável secreta para liberar a interface.

## Próximas etapas

1. Configurar e testar bindings R2/D1 sem habilitar qualquer plano pago.
2. Adicionar autenticação de usuário, catálogo/listagem e exclusão segura.
3. Implementar fila de tarefas com limites próprios para cada serviço.
4. Conectar somente modelos gratuitos/abertos com medição e interrupção automática.
5. Implementar renderização FFmpeg remota apenas se houver infraestrutura gratuita verificável.
6. Adicionar versões, feedback e aprovação humana.

> Os contadores da aplicação não conseguem medir ações feitas diretamente no painel Cloudflare ou por outros sistemas que reutilizem a conta. O bucket deve ser exclusivo e o consumo global da conta deve ser monitorado no painel. Hospedagem estática não executa renderização pesada.


## Acesso e referência vocal

- Os endpoints de upload ficam acessíveis publicamente; os limites internos, o teto por arquivo e a pausa em caso de falha do medidor continuam ativos. Isso não equivale a autenticação de usuário.
- A área **Minha voz** grava uma amostra pelo microfone, permite ouvir e enviar o áudio ao bucket como referência. Ela não clona a voz por conta própria.
- O motor de voz será escolhido pelo usuário numa etapa posterior. Nenhum provedor pago deve ser ativado automaticamente.
