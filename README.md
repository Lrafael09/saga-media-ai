# SAGA MEDIA AI

Central de produção de conteúdo com IA: recebe vídeos, fotos e referências, organiza materiais, planeja edições, renderiza versões para TikTok/Reels e entrega tudo para revisão humana.

## Regras do produto

- Custo recorrente obrigatório: R$ 0. A arquitetura deve respeitar cotas gratuitas e pausar antes de gerar cobranças.
- Não depender do computador pessoal do usuário.
- Autonomia criativa para propor e executar edições, aceitando instruções e pedidos de refação.
- Nenhum vídeo é publicado automaticamente: toda entrega exige revisão e aprovação do usuário.
- Quatro entregas programadas por dia: 12:00, 15:00, 18:00 e 21:00 (America/Sao_Paulo).
- Aceitar vídeos verticais e horizontais, fotos, áudio e referências.
- Adaptar horizontal para visualização mobile sem esticar: reenquadramento, fundo desfocado ou composição vertical.
- Preservar originais e metadados; excluir arquivos somente após confirmação explícita do usuário.
- Manter análises e preferências separadas dos arquivos de mídia.
- Priorizar exportação limpa para redes sociais, evitando recompressões desnecessárias.

## Estado atual

Primeira etapa: protótipo navegável do painel, sem backend, upload real, IA ou renderização conectados ainda. A interface usa dados demonstrativos.

## Estrutura

- `index.html`: painel web.
- `styles.css`: identidade visual e layout responsivo.
- `app.js`: interações demonstrativas do protótipo.

## Próximas etapas

1. Validar o painel e o fluxo de revisão.
2. Definir armazenamento de mídia e banco de dados dentro das cotas gratuitas disponíveis.
3. Implementar upload real, catálogo de ativos e controle de capacidade.
4. Implementar fila de tarefas, agendamento e processamento de vídeo.
5. Conectar modelos de IA gratuitos/abertos com limites transparentes.
6. Implementar renderização FFmpeg em infraestrutura remota compatível com o orçamento zero.
7. Adicionar histórico de feedback, versões e aprovação humana.

> Importante: hospedagem estática gratuita não executa renderizações pesadas. O motor de vídeo e a IA serão conectados em etapas próprias, após validar limites, disponibilidade e política de cobrança de cada serviço.
