<!-- Safari stutters on animated AVIF, so the HEIC lines hand it the WebP -->
<a href="https://samurai-ai.dev">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (max-width: 640px)" srcset="assets/hero-phone-still.webp">
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-still.webp">
    <source media="(max-width: 640px)" type="image/heic" srcset="assets/hero-phone.webp">
    <source media="(max-width: 640px)" type="image/avif" srcset="assets/hero-phone.avif">
    <source media="(max-width: 640px)" srcset="assets/hero-phone.webp">
    <source type="image/heic" srcset="assets/hero.webp">
    <source type="image/avif" srcset="assets/hero.avif">
    <img src="assets/hero.webp" width="100%" alt="A white steel samurai with burning eyes draws his katana, wrapped in red fire. His eyes reflect in the blade.">
  </picture>
</a>

# I find bugs in open source and fix them

OpenAI, Telegram, Google, NestJS, Symfony and other projects have merged my fixes.

[samurai-ai.dev](https://samurai-ai.dev) · [All my merged pull requests](https://github.com/search?q=is%3Apr+is%3Amerged+author%3AMort1d+-user%3AMort1d&type=pullrequests)

<a href="https://github.com/search?q=is%3Apr+is%3Amerged+author%3AMort1d+-user%3AMort1d&amp;type=pullrequests">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (max-width: 640px), (prefers-reduced-motion: reduce) and (min-width: 768px) and (max-width: 900px) and (min-height: 600px)" srcset="assets/city-phone-still.svg">
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/city-still.svg">
    <source media="(max-width: 640px), (min-width: 768px) and (max-width: 900px) and (min-height: 600px)" srcset="assets/city-phone.svg">
    <img src="assets/city.svg" width="100%" alt="A moonlit city at night. A small samurai runs over the roofs and cuts a block that says bug. Each tower is an open-source project that merged my code, and each red window is one merged pull request.">
  </picture>
</a>

Each tower is a project that merged my code, and each red window is one merged pull request. The city redraws itself once a day.

<details>
<summary><b>Show every fix and what was broken</b></summary>
<br>

| Project | What was broken |
| --- | --- |
| **[claude-mem](https://github.com/thedotmack/claude-mem)**<br><!-- stars thedotmack/claude-mem -->124k stars<!-- end --> | Keys in colored terminal output, such as `grep --color=always`, were saved in clear text and sent to the model. [#8557](https://github.com/thedotmack/claude-mem/pull/8557) |
| **[T3 Code](https://github.com/pingdotgg/t3code)**<br><!-- stars pingdotgg/t3code -->118k stars<!-- end --> | On Windows, reverting an agent's changes could delete files outside the project. [#66901](https://github.com/pingdotgg/t3code/pull/66901)<br><br>The Diff panel froze while an agent was running quick commands. [#66910](https://github.com/pingdotgg/t3code/pull/66910)<br><br>The Windows app could not delete a worktree that held read-only files, such as a cloned repository. [#67274](https://github.com/pingdotgg/t3code/pull/67274) |
| **[RAGFlow](https://github.com/infiniflow/ragflow)**<br><!-- stars infiniflow/ragflow -->97k stars<!-- end --> | Russian, Greek, Arabic and Hebrew text files in older encodings came out as gibberish. [#24275](https://github.com/infiniflow/ragflow/pull/24275) |
| **[NestJS](https://github.com/nestjs/nest)**<br><!-- stars nestjs/nest -->77k stars<!-- end --> | A Kafka microservice crashed on its first start if its topics did not exist yet. [#19120](https://github.com/nestjs/nest/pull/19120)<br><br>During a rolling update, every request with a new Kafka pattern failed until the old instances were gone. [#19141](https://github.com/nestjs/nest/pull/19141) |
| **[Ultralytics YOLO](https://github.com/ultralytics/ultralytics)**<br><!-- stars ultralytics/ultralytics -->64k stars<!-- end --> | Training could overwrite or delete depth maps and other `.npy` files that were stored next to the images. [#28070](https://github.com/ultralytics/ultralytics/pull/28070)<br><br>Two runs could save to the same folder, so a second training silently replaced the best model of the first. [#28087](https://github.com/ultralytics/ultralytics/pull/28087)<br><br>All user settings were lost when the settings file could not be read. [#28093](https://github.com/ultralytics/ultralytics/pull/28093) |
| **[Fiber](https://github.com/gofiber/fiber)**<br><!-- stars gofiber/fiber -->41k stars<!-- end --> | An upload over the size limit ended in a network error instead of a clear 413 answer. [#5286](https://github.com/gofiber/fiber/pull/5286) |
| **[ZXing](https://github.com/zxing/zxing)**<br><!-- stars zxing/zxing -->34k stars<!-- end --> | Compact QR codes with emoji failed at random when a server created them on several threads. [#2245](https://github.com/zxing/zxing/pull/2245) |
| **[Glances](https://github.com/nicolargo/glances)**<br><!-- stars nicolargo/glances -->34k stars<!-- end --> | On Windows, the process list took over 10 seconds to refresh and kept half a CPU core busy. [#4050](https://github.com/nicolargo/glances/pull/4050) |
| **[Filament](https://github.com/filamentphp/filament)**<br><!-- stars filamentphp/filament -->32k stars<!-- end --> | Saving a record could drop its uploaded files if the storage was unreachable when the form opened. [#21612](https://github.com/filamentphp/filament/pull/21612) |
| **[Symfony](https://github.com/symfony/symfony)**<br><!-- stars symfony/symfony -->31k stars<!-- end --> | On Windows, a site answered with a 500 when several requests arrived right after a file was edited. [#70822](https://github.com/symfony/symfony/pull/70822)<br><br>On Windows, the cache could return a wrong value or end in a 500 while another process was writing it. [#71030](https://github.com/symfony/symfony/pull/71030) |
| **[Google Lighthouse](https://github.com/GoogleChrome/lighthouse)**<br><!-- stars GoogleChrome/lighthouse -->31k stars<!-- end --> | Performance audits crashed or undercounted blocking time when a page's main frame moved to another process. [#17777](https://github.com/GoogleChrome/lighthouse/pull/17777) |
| **[Buzz](https://github.com/chidiwilliams/buzz)**<br><!-- stars chidiwilliams/buzz -->23k stars<!-- end --> | A file that was stopped in the queue and started again was transcribed twice, so every line was in the transcript twice. [#1815](https://github.com/chidiwilliams/buzz/pull/1815) |
| **[PHPMailer](https://github.com/PHPMailer/PHPMailer)**<br><!-- stars PHPMailer/PHPMailer -->22k stars<!-- end --> | After the mail server refused one message, every later message in the same loop failed too. [#3461](https://github.com/PHPMailer/PHPMailer/pull/3461) |
| **[grpc-gateway](https://github.com/grpc-ecosystem/grpc-gateway)**<br><!-- stars grpc-ecosystem/grpc-gateway -->20k stars<!-- end --> | A client that sent a malformed message to a streaming endpoint got "context canceled" instead of a 400 with the reason. [#7955](https://github.com/grpc-ecosystem/grpc-gateway/pull/7955) |
| **[OpenAI Codex Security](https://github.com/openai/codex-security)**<br><!-- stars openai/codex-security -->14k stars<!-- end --> | Saved security scans became unreadable when Git could not identify the checkout, for example with no Git installed or a worktree detached from its main repo. [#4504](https://github.com/openai/codex-security/pull/4504) |
| **[compromise](https://github.com/spencermountain/compromise)**<br><!-- stars spencermountain/compromise -->12k stars<!-- end --> | Making a noun plural or singular lost its quotes, brackets and hyphens, so `the check-in desk` became `the check in desks`. [#1477](https://github.com/spencermountain/compromise/pull/1477) |
| **[Telegram for macOS](https://github.com/TelegramMessenger/telegram-macos)**<br>the official app | A forwarded message lost its price in a paid chat and its "every day" repeat, and a muted channel still rang. [#4927](https://github.com/TelegramMessenger/telegram-macos/pull/4927) |
| **[Google Go CDK](https://github.com/google/go-cloud)**<br><!-- stars google/go-cloud -->9.9k stars<!-- end --> | If Kafka deleted old messages before a slow reader got to them, the subscription silently stopped receiving anything from that partition. [#3950](https://github.com/google/go-cloud/pull/3950) |
| **[Orval](https://github.com/orval-labs/orval)**<br><!-- stars orval-labs/orval -->6.7k stars<!-- end --> | A pattern ending with a slash, such as `^https:\/\/`, made the generated Zod file crash on import. [#5145](https://github.com/orval-labs/orval/pull/5145) |
| **[docx](https://github.com/dolanmiu/docx)**<br><!-- stars dolanmiu/docx -->6.0k stars<!-- end --> | Word could not open a document made from a template if a repeated table row had a footnote or a comment. [#4143](https://github.com/dolanmiu/docx/pull/4143)<br><br>A file attached to a comment was lost if the comment was on several places in the document. [#4145](https://github.com/dolanmiu/docx/pull/4145)<br><br>Word could not open the document if a repeated table row had a chart. [#4149](https://github.com/dolanmiu/docx/pull/4149)<br><br>Word could not open a new document with the same chart in two places. [#4154](https://github.com/dolanmiu/docx/pull/4154) |
| **[JSqlParser](https://github.com/JSQLParser/JSqlParser)**<br><!-- stars JSQLParser/JSqlParser -->5.9k stars<!-- end --> | Parsing and printing back an Oracle hierarchical query silently dropped `PRIOR`, so the query could return different rows. [#3083](https://github.com/JSQLParser/JSqlParser/pull/3083) |
| **[Rhai](https://github.com/rhaiscript/rhai)**<br><!-- stars rhaiscript/rhai -->5.9k stars<!-- end --> | Two scripts that import each other crashed the whole host program, even with the module limit set. [#1310](https://github.com/rhaiscript/rhai/pull/1310) |
| **[Tabularis](https://github.com/TabularisDB/tabularis)**<br><!-- stars TabularisDB/tabularis -->5.8k stars<!-- end --> | A SQLite or MySQL database restored from a dump came back without its triggers. [#2214](https://github.com/TabularisDB/tabularis/pull/2214) |
| **[Excel MCP Server](https://github.com/haris-musa/excel-mcp-server)**<br><!-- stars haris-musa/excel-mcp-server -->4.4k stars<!-- end --> | Editing one cell rewrote the workbook's charts and broke them. [#404](https://github.com/haris-musa/excel-mcp-server/pull/404)<br><br>A workbook with a button linked to another sheet no longer opened in Excel after an edit. [#451](https://github.com/haris-musa/excel-mcp-server/pull/451)<br><br>Pictures vanished or lost their look after any edit. [#452](https://github.com/haris-musa/excel-mcp-server/pull/452)<br><br>A macro-enabled workbook with a button no longer opened after an edit. [#454](https://github.com/haris-musa/excel-mcp-server/pull/454)<br><br>Editing a workbook deleted charts that sat next to certain shapes or picture effects. [#455](https://github.com/haris-musa/excel-mcp-server/pull/455)<br><br>Any edit reset the size, colours, fonts and pictures of every cell note in the workbook. [#457](https://github.com/haris-musa/excel-mcp-server/pull/457) |

</details>

<!-- review -->

More pull requests are in review at MoneyPrinterTurbo, claude-mem, Supabase, T3 Code, nvm, Puppeteer and [29 more](https://github.com/search?q=is%3Apr+is%3Aopen+author%3AMort1d+-user%3AMort1d&type=pullrequests).

<!-- end review -->

## What I build

I build AI agents, Telegram bots and websites. In the past year I shipped more than ten products.

**[motion-graphics-skills](https://github.com/Mort1d/motion-graphics-skills)**: send your agent a link and ask for a video. It animates in code, writes the music and renders the MP4.

<a href="https://github.com/Mort1d/motion-graphics-skills">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/motion-still.webp">
    <source type="image/heic" srcset="assets/motion.webp">
    <source type="image/avif" srcset="assets/motion.avif">
    <img src="assets/motion.webp" width="100%" alt="A short promo made by the skill. Big type slams in: Make it move. Every frame. Every beat.">
  </picture>
</a>
