# tree-sitter-raylang

[raylang](https://raylang.dev) grammar for [tree-sitter](https://tree-sitter.github.io/tree-sitter/).

It mirrors the normative EBNF in the language [SPEC](https://github.com/ray-language/raylang/blob/main/SPEC.md) and is validated against the full `.ray` corpus of the [raylang repository](https://github.com/ray-language/raylang) (280+ files: examples, self-hosted toolchain, packages and benchmarks) — every file must parse without errors.

## Use

- **Editors**: this grammar powers the raylang extension for [Zed](https://zed.dev), and can be used from any tree-sitter consumer (Neovim, Helix, Emacs…). `queries/highlights.scm` ships general-purpose highlight captures.
- **File types**: `.ray` (scope `source.raylang`).

## Development

```sh
npm install
npx tree-sitter generate --abi 14   # regenerate src/ after editing grammar.js
npx tree-sitter test                # corpus unit tests (test/corpus/)
sh tools/parse-corpus.sh ../raylang # dogfooding: parse every .ray in the language repo
```

The generated parser (`src/`) is committed, as tree-sitter consumers fetch it directly. ABI 14 is used for maximum runtime compatibility.

## License

MIT — see [LICENSE](LICENSE).
