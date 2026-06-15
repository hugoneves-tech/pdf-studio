# PDF Studio

Web app multi-ficheiro tipo Adobe Acrobat Pro para PDFs. 100% no browser (client-side).
As funções de manipulação, anotação, formulários, assinatura e OCR funcionam **sem qualquer chave**.
As funções de IA (resumo, perguntas, extração) usam a API Google Gemini com **chave introduzida pelo utilizador**.

## Stack

- **React 19 + TypeScript + Vite 8**
- **pdfjs-dist 6** — renderização/visualização de páginas + extração de texto
- **pdf-lib 1.17** — manipulação de páginas (reordenar, rodar, apagar, inserir, dividir, juntar), formulários, escrita de anotações/assinatura
- **tesseract.js 7** — OCR (português `por` + inglês `eng`)
- **@google/generative-ai** — funções de IA opcionais (Gemini)

## Princípios de arquitetura

1. **Fonte de verdade = bytes do PDF.** Cada documento aberto guarda um `Uint8Array`. As operações de página produzem novos bytes com pdf-lib; o viewer re-renderiza a partir dos bytes via pdf.js. Isto evita divergência entre os dois motores.
2. **Multi-ficheiro por tabs.** `documents: PdfDoc[]` no estado da app; `activeId` seleciona o ativo.
3. **IA é um add-on isolado.** Toda a app funciona sem chave. A camada de IA lê a chave do `apiKeyStore`; sem chave válida os controlos ficam desativados com aviso claro.
4. **Chave nunca em código.** Introduzida na UI. Toggle "guardar neste dispositivo": ON → `localStorage`; OFF → só memória da sessão (`sessionStorage`, descartada ao fechar o separador). Default OFF (seguro em PC público).

## Estrutura de pastas

```
src/
  state/
    PdfContext.tsx     # estado global: documentos, ativo, ações de página
    apiKeyStore.ts     # get/set/clear chave Gemini (local vs sessão), validação
  lib/
    pdfjs.ts           # setup worker + carregar documento pdf.js
    pageOps.ts         # pdf-lib: rotate/delete/reorder/insert/split/merge
    render.ts          # render página pdf.js -> canvas / imagem (para OCR/thumbs)
    textExtract.ts     # extração de texto pdf.js (para IA)
    markdown.ts        # PDF -> Markdown 100% no browser (sem servidor)
    ocr.ts             # tesseract por+eng
    gemini.ts          # chamadas IA (resumo, Q&A, extração)
    annotations.ts     # tipos de anotação + burn-in via pdf-lib
  components/
    Toolbar.tsx        # ações globais + abrir/guardar
    Tabs.tsx           # multi-ficheiro
    Thumbnails.tsx     # sidebar de páginas (reordenar/rodar/apagar/inserir)
    Viewer.tsx         # render da página ativa + camadas de texto/anotação/forms/assinatura
    PdfTextLayer.tsx   # camada de texto selecionável (pdf.js TextLayer)
    AnnotationLayer.tsx
    AnnotatePanel.tsx
    HighlightPanel.tsx # realçar texto selecionado + comentários
    FormsPanel.tsx
    SignaturePad.tsx
    OcrPanel.tsx
    MarkdownPanel.tsx  # converter para Markdown
    AiPanel.tsx        # painel IA + campo de chave + toggle
  App.tsx
```

## Plano por fases

- **Fase 1 — Viewer core.** Abrir 1+ PDFs, tabs, render de páginas (pdf.js), navegação, zoom. ✅ critério: PDF abre e mostra-se sem erros de consola.
- **Fase 2 — Operações de página.** pdf-lib: reordenar (drag nas thumbnails), rodar, apagar, inserir (de outro ficheiro/página em branco), dividir (extrair intervalo), juntar (append doutro PDF). Cada op gera novos bytes e re-render.
- **Fase 3 — Anotações.** Realce, nota (sticky), desenho livre, formas (linha/retângulo/elipse/seta), texto sobreposto. Camada SVG/canvas por página; gravar (burn-in) no PDF via pdf-lib.
- **Fase 4 — Formulários + assinatura.** Detetar e preencher AcroForm (texto, checkbox, radio, dropdown). Assinatura: desenhar/escrever/imagem, colocar na página e gravar.
- **Fase 5 — OCR.** Render página->imagem, Tesseract `por+eng`, mostrar texto extraído e permitir copiar/descarregar. Sem chave.
- **Fase 6 — IA (Gemini).** Painel com campo de chave + toggle "guardar neste dispositivo". Resumo do documento, perguntas sobre conteúdo, extração de dados. Desativado e assinalado quando não há chave válida.
- **Fase 7 — Polish + verificação.** Export (descarregar PDF resultante), estados de loading/erro, responsivo, consola limpa, `npm run build` e lint limpos.
- **Fase 8 — Realce de texto + comentários.** Modo "Realce": camada de texto do pdf.js (`PdfTextLayer`) torna o texto selecionável; ao selecionar surge um popover «Realçar»/«Comentar». Realces comentados têm marcador (ponto vermelho) e aparecem na lista de comentários (saltar à página, editar, apagar, exportar `.txt`). Burn-in dos realces (e marcadores) via pdf-lib.
- **Fase 9 — Converter para Markdown (client-side).** `markdown.ts` reconstrói o documento a partir do texto do pdf.js (títulos por tamanho de letra, parágrafos por espaçamento). Sem servidor nem chave.
- **Fase 10 — Vista contínua + marcações + editar texto.**
  - **Vista contínua scrollável:** `Viewer` renderiza todas as páginas numa coluna com scroll; `PageView` faz render lazy (IntersectionObserver) e reporta a página visível. Navegação (toolbar/miniaturas) faz scroll suave via `scrollReq`. Miniaturas mais pequenas (sidebar 124px).
  - **Marcações de texto:** seleção real (text layer) → popover com Realçar / Sublinhar / Rasurar / Comentar. Tipos `highlight | underline | strikethrough` + burn-in.
  - **Comentários:** editor inline na lista (sem `window.prompt`); adicionar/editar/eliminar; marcador (ponto vermelho) e exportação `.txt`.
  - **Editar texto:** modo "Editar" — clicar numa linha tapa o original (`whiteout`) e sobrepõe texto novo editável; grava no PDF.
- **Fase 11 — Organização, fontes e visibilidade de comentários.**
  - **Organizar (estilo Adobe):** modo "Páginas" mostra `OrganizeGrid` no centro — grelha de páginas com drag-and-drop para reordenar, adicionar página em branco, inserir PDF, rodar e apagar. A tira lateral (`Thumbnails`) passou a miniaturas de **tamanho de caixa uniforme**, scrollável, só para navegação.
  - **Editar texto avançado:** popup com tipo de letra (`Helvetica`/`Times`/`Courier` — `StandardFonts` no burn-in), tamanho e **cor de fundo** (detetada por amostragem do canvas em `sampleBg`, ou escolhida). `whiteout` usa essa cor; `text` guarda `fontFamily`/`fontSize`.
  - **Comentários visíveis:** marcador 💬 clicável sobre a marcação (`CommentMarker`) que abre um popover com a citação e o texto do comentário (independente do modo/camada).
- **Fase 12 — Barra de modos no topo, exportações Office, desktop e deploy.**
  - **Barra de modos horizontal** no topo (`.mode-bar`) em vez de lateral; o painel lateral mostra só os controlos do modo ativo.
  - **Comentários inline:** o editor do comentário abre na própria página (`PageView`: `commentEditor`), com marcadores 💬 clicáveis em qualquer modo. (Substituiu o fluxo confuso anterior baseado em `prompt`/painel.)
  - **Exportar (`ExportPanel` + `lib/exporters.ts`):** `.docx` (docx, com **quebra de página** por página, títulos, listas, tamanho de corpo), `.xlsx` (exceljs), `.pptx` (pptxgenjs), `.md`, `.txt`, `.html`. Base partilhada `extractDocLines` em `markdown.ts`. Carregados via `import()` dinâmico (chunk separado).
  - **Editar texto avançado:** popup com tipo de letra (`StandardFonts`), tamanho e cor de fundo detetada (`sampleBg`).
  - **Desktop (Electron):** `electron/main.cjs` + `preload.cjs`. Instalador NSIS **por-utilizador** (sem admin) + **portátil**, associação `.pdf`, abertura por argv/menu → IPC `open-pdf` → `App` cria `File` e chama `openFiles`. `vite base:'./'` para funcionar em `file://` e em GitHub Pages.
  - **Web app:** workflow `.github/workflows/deploy.yml` publica `dist/` no GitHub Pages. Repo git próprio em `pdf-studio/` (commit inicial feito; falta `git push` para o GitHub — requer credenciais do utilizador).
- **Fase 12 — Comentários inline, barra de modos no topo, exportação Office.**
  - **Comentários inline:** clicar 💬 cria a marcação e abre logo um editor na própria página (textarea); clicar no marcador 💬 reabre para ver/editar/apagar. Tudo em `PageView` (estado `commentEditor`); a `HighlightPanel` mantém lista/saltar/exportar.
  - **Barra de modos no topo:** `.mode-bar` horizontal (substitui a navegação lateral); só o painel ativo fica na lateral. Ícones/labels mais limpos (Organizar, Editar texto, Exportar…).
  - **Exportar (`ExportPanel` + `lib/exporters.ts`):** Word `.docx` (lib `docx`), Excel `.xlsx` (`exceljs`), PowerPoint `.pptx` (`pptxgenjs`), Markdown, Texto, HTML. Base partilhada `extractDocLines` (markdown.ts). Os exportadores Office são carregados por **import dinâmico** (chunk separado) para não pesar no bundle inicial.

## Decisão: integração opendataloader-pdf

O pacote `opendataloader-pdf` (PyPI) é um wrapper Python de uma CLI **Java** (exige Java 11+ e Python 3.10+), logo **não corre no browser** e exigiria um backend local. Por decisão do utilizador, optou-se por manter a app 100% client-side e implementar a conversão para Markdown com pdf.js (`markdown.ts`), em vez de adicionar backend. Limitação: não reconstrói tabelas/layout complexo; para isso seria necessário reativar essa via (backend a correr a CLI Java).

## Comandos

- `npm run dev` — servidor de desenvolvimento
- `npm run build` — build de produção (tem de ficar limpo)
- `npm run lint` — ESLint (tem de ficar limpo)

## Notas técnicas

- **Worker pdf.js:** `import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'` e `GlobalWorkerOptions.workerSrc = worker`.
- **Cópia de buffers:** pdf.js consome (detach) o `ArrayBuffer`. Passar sempre uma cópia (`bytes.slice(0)`) ao pdf.js para manter os bytes-fonte intactos.
- **Critério de conclusão (do goal):** arranca com `npm run dev` sem erros; `npm run build` limpo; cada funcionalidade acessível e demonstrada com PDF de teste; não-IA funciona sem chave; IA ativa com chave válida; consola sem erros.
