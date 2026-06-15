# PDF Studio

Editor de PDF no browser, tipo Adobe Acrobat, **100% client-side** (sem servidor). Funciona como **web app** e como **app de desktop** (Electron). As funções de IA (Google Gemini) são opcionais e dependem de uma chave introduzida pelo utilizador.

## Funcionalidades

- **Visualização** contínua e scrollável (pdf.js), zoom, miniaturas.
- **Organizar páginas** (estilo Acrobat): arrastar para reordenar, adicionar/inserir, apagar, rodar.
- **Manipulação** (pdf-lib): reordenar, rodar, apagar, inserir, dividir/extrair, juntar.
- **Anotações**: realce, nota, desenho livre, formas (linha, seta, retângulo, elipse), texto sobreposto.
- **Realçar / sublinhar / rasurar** texto selecionado + **comentários** (editor inline, marcadores clicáveis).
- **Editar texto**: substitui texto existente com escolha de tipo de letra, tamanho e cor de fundo (detetada).
- **Formulários** AcroForm: preencher e fixar.
- **Assinatura**: desenhar, escrever ou imagem.
- **OCR** (Tesseract.js, português + inglês) — sem chave.
- **Exportar**: Word (.docx, com quebras de página), Excel (.xlsx), PowerPoint (.pptx), Markdown, Texto, HTML.
- **IA (Gemini, opcional)**: resumo, perguntas e extração. A chave é introduzida na interface; com a opção "guardar neste dispositivo" ativa fica em `localStorage`, caso contrário fica só na sessão (segura em PC público). Sem chave, o resto da app funciona normalmente.

## Desenvolvimento

```bash
npm install
npm run dev        # servidor de desenvolvimento (web)
npm run build      # build de produção (dist/)
npm run lint       # ESLint
```

## App de desktop (Electron)

```bash
npm run electron:dev        # app de desktop a apontar ao servidor de dev
npm run electron:build      # instalador Windows (NSIS) + versão portátil -> release/
npm run electron:portable   # apenas a versão portátil (.exe que corre sem instalar)
```

- **Sem privilégios de administrador:** o instalador NSIS está configurado como **por-utilizador** (`perMachine: false`), pelo que instala em `%LOCALAPPDATA%` e regista a associação de ficheiros `.pdf` no utilizador atual — não pede admin. Em PCs muito bloqueados, use a **versão portátil** (`release/*portable*.exe`), que corre diretamente sem instalar.
- **Abrir PDFs diretamente:** depois de instalado, faça duplo-clique num `.pdf` (ou "Abrir com → PDF Studio"). A app também tem **Ficheiro → Abrir PDF…** (Ctrl+O).

## Web app (GitHub Pages)

O `dist/` é estático. Em cada push para `main`, o workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) faz build e publica no GitHub Pages.

Para ativar: no GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**. A app fica em `https://<utilizador>.github.io/<repo>/`.

## Stack

React 19, TypeScript, Vite 8, pdf.js, pdf-lib, Tesseract.js, docx, exceljs, pptxgenjs, @google/generative-ai, Electron.
