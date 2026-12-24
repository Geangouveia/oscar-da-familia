# 🏆 Oscar da Família — Premiação de Natal

Aplicativo web completo para votação secreta em tempo real no celular e cerimônia de entrega dos prêmios no telão/TV.

## ✨ O que já está pronto
- **16 participantes cadastrados** (Raquelzinha, Gleyci, Ana Júlia, Jullyane, Rhyan, Guinho, Guinhozinho, Karina, Monique, Márcia, Ivanildo, Jonatas, Jubinha, Laninha, Raquel e Heitorzinho).
- **25 categorias oficiais** da premiação, incluindo tratamento especial para **Casal do ano** e os Grandes Prêmios (*Revelação do ano* e *Personalidade do ano*).
- **Cabine de Votação Secreta (mobile-first):**
  - Cada pessoa seleciona seu nome ao entrar (1 voto por pessoa).
  - **Autovoto bloqueado** automaticamente (inclusive no banco de dados e na categoria *Casal do ano*).
  - Salvamento automático a cada voto + revisão antes de lacrar o envelope.
- **Painel do Organizador (PIN padrão: `2026`):**
  - Acompanhamento ao vivo de quem já votou (**Escudo Anti-Spoiler** ligado por padrão!).
  - Botões para liberar outro celular ou zerar um participante em caso de clique errado.
  - Gerenciador de casais para **Casal do ano** sincronizado com todos os celulares.
  - Resumo pronto para copiar e mandar no grupo da família no WhatsApp.
- **Modo Telão / Cerimônia (TV / Projetor):**
  - Holofotes dourados, rufos de tambor, abertura do envelope oficial, fanfarra de trompetes, chuva de confetes, tratamento automático de empates, pódio (Top 3) e **Cronômetro do Discurso de 30s** com música da orquestra avisando quando o tempo está acabando!

## 📸 Como adicionar as fotos
Coloque as fotos na pasta `public/fotos/` usando os nomes:
`raquelzinha.jpg`, `gleyci.jpg`, `ana-julia.jpg`, `jullyane.jpg`, `rhyan.jpg`, `guinho.jpg`, `guinhozinho.jpg`, `karina.jpg`, `monique.jpg`, `marcia.jpg`, `ivanildo.jpg`, `jonatas.jpg`, `jubinha.jpg`, `laninha.jpg`, `raquel.jpg`, `heitorzinho.jpg`.

## 🌐 Como ativar a votação ao vivo em todos os celulares (Supabase + GitHub Pages)
1. Crie um projeto gratuito no **Supabase** (ou confirme no chat para criarmos na sua organização conectada) e execute o SQL de `supabase/schema.sql`.
2. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. No repositório do **GitHub**:
   - Vá em **Settings → Secrets and variables → Actions → Variables** e crie `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e (opcional) `VITE_ORGANIZER_PIN`.
   - Em **Settings → Pages**, escolha **Source: GitHub Actions**.
   - Ao dar `git push` na branch `main`, o workflow `.github/workflows/deploy.yml` publica o site automaticamente!

## 💻 Rodar localmente
```bash
npm install
npm run dev
```
