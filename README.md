# Meus Treinos

Aplicação web responsiva (Mobile-First + Desktop) para cadastro, execução cronometrada, histórico, análises e gestão de treinos de musculação.

## Stack
- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4**
- **Zustand** (estado e cronômetro isolado)
- **Zod** (validação de formulários e importações JSON)
- **@dnd-kit** (reordenação acessível touch + desktop)
- **Lucide React** (ícones com versão fixa)
- **Firebase SDK** (Auth, App Check reCAPTCHA Enterprise, Firestore, Firebase AI Logic)

## Desenvolvimento Local

```bash
npm install
npm run dev
```

Abra `http://localhost:5173` no navegador.
Em ambiente local (`npm run dev`), a tela de login disponibiliza tanto o **Login real com Google/Firebase** quanto o **Modo Preview Local (Aluno / Admin)** para testar e evoluir a interface offline sem alterar dados de produção.

## Build de Produção

```bash
npm run typecheck
npm run build
```

> Nota: Este projeto **não** usa PWA (`manifest.json` / service worker) intencionalmente, mantendo compatibilidade com atalho comum do Safari no iPhone.
