# AIHB/SC — Site oficial

Site institucional da **Associação dos Imigrantes Haitianos no Brasil — Santa Catarina**,
construído na mesma stack/estrutura da M7 Academy: **React + Vite + TypeScript + Tailwind CSS 4**,
premium minimalista (hero escuro, cards, seções), Supabase-ready.

- Domínio previsto: **aihbsc.org** (comprado; aguardando concluir registro/setup na Hostinger)
- E-mail oficial: **aihb.santacatarina@gmail.com**
- Sem endereço, telefone ou diretoria inventados — adicionar quando a associação confirmar.

## Páginas

| Rota | Página |
|---|---|
| `#/` | Início — hero, pilares, apoio, cultura/eventos, CTA |
| `#/sobre` | Sobre — história, missão, visão, valores |
| `#/apoio` | Apoio — documentos, idioma, trabalho, educação, saúde, direitos |
| `#/cultura` | Cultura — música, gastronomia, crioulo/francês, fé, memória |
| `#/eventos` | Eventos — destaque 20/12/2026 + CTA ingressos |
| `#/ingressos` | Ingressos do banco — Solteiro R$29,90, Casal R$54,90, VIP R$129,90 (comidas/bebidas exclusivas) |
| `#/contato` | Contato — formulário PT/HT/FR, Supabase-ready |

HashRouter: funciona em hospedagem estática sem rewrite. `public/.htaccess` já força HTTPS
e traz fallback SPA caso troquem para BrowserRouter.

## Rodar local

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/
npm run preview  # testa o build
```

## Formulário / Supabase

Sem configuração, o formulário roda em **modo demonstração local** (salva no navegador, avisa na tela).
Para envio real:

1. Criar projeto Supabase da AIHB/SC (separado do M7 Academy).
2. Aplicar `supabase/migrations/20261214000000_contact_messages.sql`
   (tabela `contact_messages` + RLS: visitante insere, só equipe autenticada lê).
3. Copiar `.env.example` para `.env.local` e preencher `VITE_SUPABASE_URL` e
   `VITE_SUPABASE_PUBLISHABLE_KEY` (chave pública/publishable — nunca service_role).
4. `npm run build` e republicar `dist/`.

## Publicar na Hostinger (quando o domínio registrar)

**Não publicar sem ordem do Wagner.**

1. Concluir o registro de `aihbsc.org` na Hostinger (setup pendente: dados do registrante)
   e apontar o domínio para a hospedagem Business ativa existente (adicionar domínio/website no hPanel).
2. Ativar SSL gratuito (Let's Encrypt) no hPanel para `aihbsc.org` + `www`.
3. `npm run build` aqui e enviar **o conteúdo de `dist/`** (incluindo `.htaccess` e `logo-aihbsc.png`)
   para a pasta do site (`public_html` do domínio aihbsc.org) via Gerenciador de Arquivos, FTP ou Git deploy.
4. Testar: `https://aihbsc.org`, navegação das 7 páginas, formulário, mobile.
5. Alternativa futura igual à M7: repositório GitHub + deploy automático da branch `deploy` para o `public_html`.

## Estrutura

```
src/
  App.tsx            rotas
  components/        Layout (header/footer), ui (hero/seções/CTA)
  pages/             Home, About, Support, Culture, Events, Contact
  lib/               site.ts (dados reais), supabase.ts (formulário)
public/              logo-aihbsc.png, .htaccess
supabase/migrations/ tabela de contato + RLS
dist/                build pronto para publicar
```

## Eventos, painéis e ingressos (banco, nada em localStorage)

Migration `20261214000004_events_panels_prices.sql` APLICADA: tabelas
`events` + `ticket_types`, pedidos com `event_id/ticket_type_id/user_id/
companion_name/amount`, RLS (público lê publicado; admin CRUD; team
check-in; usuário lê só as próprias compras), RPCs `create_event_order`,
`claim_my_event_orders`, `checkin_event_order` (anti-reuso),
`reserve/release_ticket_type`.

- Preços oficiais: **Solteiro R$29,90 · Casal R$54,90 (2 pessoas, nome do
  acompanhante obrigatório) · VIP R$129,90 (comidas e bebidas exclusivas)**.
- `#/minha-conta`: painel do usuário com compras, status e QR (vincula
  compra de visitante pelo e-mail confirmado).
- `#/admin`: cadastrados por evento, busca por nome/acompanhante/e-mail/
  WhatsApp, CSV, check-in QR câmera/manual; aba Eventos com criar/editar/
  apagar evento + ingressos (só admin).
- Sem `VITE_TICKETS_LIVE=true`, cadastro grava pedido `pendente` no banco
  e nada é cobrado. Sessão de login em cookies; contato/pedidos no banco.

## Atualização 14/12/2026 noite — igual M7
- Supabase aihb-sc ligado; migrations contato/ingressos/grants/auth aplicadas.
- Auth e-mail/senha ativo, site_url aihbsc.org; profiles+roles member/team/admin, trigger cria perfil. Google: botão pronto, provider DESLIGADO até criar OAuth Client Google AIHB e colar client_id/secret no Supabase Auth (callback https://zvedeopanfdammenwqnc.supabase.co/auth/v1/callback).
- Painel `#/admin`: convidados, busca, CSV, check-in QR câmera/manual atômico anti-reuso (só team/admin; promover perfil no banco).
- Edge Functions event-checkout/event-webhook DEPLOYADAS ativas; sem ASAAS_API_KEY checkout responde 503 awaiting_gateway. Ao receber chaves: secrets ASAAS_API_KEY + ASAAS_WEBHOOK_TOKEN (+RESEND), webhook Asaas -> https://zvedeopanfdammenwqnc.supabase.co/functions/v1/event-webhook, build VITE_TICKETS_LIVE=true.
- Publicação: dist/ pronto e zip em your_files/aihbsc-dist.zip; aihbsc.org ainda mostra WordPress padrão — subir dist ao public_html do domínio na Hostinger Business (navegador) ou Git deploy repo aihbsc/aihbsc-site.

- 14/12 noite (painéis): migration 0004 aplicada, Edge Functions v2
  redeployadas, build testado, dist zip republicado. Asaas segue aguardando
  chaves; Google login depende da configuração OAuth do pai/navegador.
