# Release limitations

This portfolio edition contains five independently authored demonstration JSON datasets and deliberately excludes the original five course glossary datasets and all source PDFs. The included demo text is not copied from the original course materials.

The original project loader was designed for five course datasets. This portfolio edition supplies demonstration datasets at those same runtime paths:

- `src/data/module-01.json`
- `src/data/module-02.json`
- `src/data/module-03.json`
- `src/data/module-04.json`
- `src/data/module-05.json`

The five files in this release are synthetic, independently authored demonstrations, not the original 268 concepts. Their presence allows the application and its full test suite to run independently without transferring the original glossary content. This edition therefore demonstrates application functionality, not the complete course learning catalog.

The invented `src/data/demo-glossary.js` file remains a separate demo-only fixture and is not an automatic fallback for failed dataset loading.

No IBM-derived course definitions or source PDFs are included. The original course-content redistribution status remains unresolved; this release makes no claim that the original content has been cleared.

Some retained source-audit, duplicate-analysis, and implementation reports describe the original project's course materials and extraction history. They are historical documentation from that project and do not describe or provide the demonstration datasets in this portfolio edition.
