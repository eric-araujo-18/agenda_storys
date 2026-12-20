# Agenda Story

Aplicativo web (PWA, instalável no celular) para gerenciar horários de atendimento e transformar a agenda em Stories prontos para o Instagram (1080 × 1920).

- **Agenda**: rotina semanal por dia (domingo incluso), vários períodos, pausas, folgas e horários especiais por data. Toque para marcar livre ⇄ ocupado, seleção múltipla, ações em lote, desfazer/refazer.
- **Editor**: textos, imagens, logomarca, formas e a agenda; arrastar, redimensionar, girar (alças ou pinça com dois dedos), camadas, travar, alinhar, guias, grade, zoom, desfazer/refazer, verificação automática (texto cortado, sobreposição, contraste, fora da área segura).
- **Datas**: "Mostrar data", "Mostrar ano" e "Mostrar período geral" são independentes; ocultar nunca altera as datas reais. Períodos de um dia, semana, 15 dias, mês ou personalizado, com divisão em vários Stories.
- **Exportação**: PNG ou JPG em 1080 × 1920, gerada pelo mesmo motor da visualização. Compartilhamento nativo do arquivo (Instagram, WhatsApp…) com download como alternativa; ZIP quando há vários Stories.
- **Dados**: tudo fica no aparelho (IndexedDB) e funciona sem internet. Em Configurações há backup/restauração em arquivo para levar os dados a outro aparelho.

## Usar no celular

App publicado: **https://eric-araujo-18.github.io/agenda_storys/**

- **Android (Chrome):** abra o endereço → menu ⋮ → **Instalar app** (ou **Adicionar à tela inicial**).
- **iPhone (Safari):** abra o endereço → **Compartilhar** → **Adicionar à Tela de Início**.

Cada envio para a `main` publica uma nova versão automaticamente (`.github/workflows/deploy.yml`); o app instalado se atualiza sozinho.

## Rodar

```bash
npm install
npm run dev        # desenvolvimento em http://localhost:5173
npm run build      # checagem de tipos + build de produção em dist/
npm run preview    # serve o build (necessário para testar o PWA/offline)
```

O app é estático: o conteúdo de `dist/` pode ser publicado em qualquer hospedagem com HTTPS (o service worker e o compartilhamento de arquivos exigem HTTPS).

## Testes

```bash
npm test           # testes unitários (datas, horários, layout da agenda, modelos, persistência)
npx playwright install chromium   # uma vez
npm run e2e        # ponta a ponta no build de produção, em celular (toque) e desktop
```

Para usar um Chromium/Chrome já instalado: `PW_CHROMIUM_PATH=/caminho/do/chrome npm run e2e`.

Os testes de ponta a ponta cobrem: domingo configurável, marcação por toque, seleção múltipla, fundo com foto da galeria, título e logomarca, arrastar/redimensionar/girar (toque e mouse), desfazer/refazer, visualização idêntica à imagem exportada (comparação de pixels), exportação 1080 × 1920 em PNG e JPG, download, compartilhamento nativo e alternativa sem compartilhamento, salvar e recuperar após recarregar, opções de data independentes, virada de mês/ano, vários Stories, ZIP, manifesto/ícones e funcionamento offline.

## Estrutura

```
src/lib/          datas, horários, períodos, cores (lógica pura, testada)
src/engine/       modelo do Story, layout da agenda, renderização Konva (edição e exportação), fundos, verificação
src/templates/    modelos prontos
src/editor/       estado e painéis do editor
src/store/        persistência (IndexedDB) da agenda, identidade visual, projetos e imagens
src/pages/        telas
tests/            testes unitários (Vitest)
e2e/              testes de ponta a ponta (Playwright)
scripts/          geração dos ícones do PWA (`npm run icons`)
```

## Limitações conhecidas

- Sem servidor: não há sincronização automática entre aparelhos (use o backup em Configurações).
- Geração de fundos por IA não está disponível, pois exige um serviço externo; os fundos vêm da biblioteca embutida ou de fotos da galeria.
- O compartilhamento direto depende do navegador (Chrome no Android e Safari no iPhone suportam); nos demais a imagem é baixada e o app mostra como postar.
