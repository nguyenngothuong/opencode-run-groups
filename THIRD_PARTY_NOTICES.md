# Fork provenance

This repository vendors and modifies the npm distribution of
[opencode-fold-tools@0.1.1](https://github.com/ningzimu/opencode-fold-tools) by ningzimu.
The original row matching, tool output panels, native diff handling, subtask links,
and configuration installer originate there. Original MIT notices remain in LICENSE.

Fork changes copyright (c) 2026 nguyenngothuong, under the same MIT license:
whole-turn folding, final-answer preservation, aggregate run metadata, and regression tests.
This is an independent community fork, not an official upstream release.

# Attribution

This project grew from a local adaptation of [opencode-fold-diffs](https://github.com/tannerbruhn/opencode-fold-diffs) by Tanner Bruhn, licensed under MIT (copyright 2026 tanman24). Its approach to discovering tool renderables and preserving native file diffs informed this implementation. The original copyright notice is retained in LICENSE.

OpenCode and OpenTUI are separate projects. This is an independent community plugin, not an official OpenCode product.

The installer uses [jsonc-parser](https://github.com/microsoft/node-jsonc-parser), licensed under MIT, to preserve JSONC settings and comments. The plugin itself has no runtime package imports beyond Node built-ins.
