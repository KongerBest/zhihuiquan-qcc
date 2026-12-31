# 第三方组件

- 图标使用 Lucide，部分源自 Feather。完整 ISC 和 MIT 声明见 [tools/LUCIDE-LICENSE.txt](tools/LUCIDE-LICENSE.txt) 和 [center/public/license.txt](center/public/license.txt)。
- [二维码生成器](miniprogram/lib/qrcode.js)来自 Kazuhiko Arase，MIT 声明保留在文件中。
- [解压模块](miniprogram/lib/inflate.js)为 pako 1.0.11 的静态构建，保留了 MIT 及 zlib 相关声明。
- 电脑端共享脚本 [shared.js](center/public/shared.js)包含以上二维码和解压模块的副本，保留对应声明。

## 可选开发依赖

本机演练使用已提交的静态资源。以下工具仅在重新生成对应资源或运行扩展测试时需要。建议在独立工作副本中安装所需的依赖。

| 脚本 | 所需模块 |
| --- | --- |
| tools/build-center.cjs | lucide 1.8.0 |
| tools/icons.cjs、tools/apply-icon.cjs | sharp，前者另需 lucide |
| tools/ppt-template.cjs | pptxgenjs、jszip |
| tools/bundle-inflate.cjs | pako 1.0.11 |
| tools/test-desk-login.cjs | playwright 和 Chrome，解码测试另需 sharp、jsqr。先运行 `node tools/build-desk.cjs` |

云函数的 wx-server-sdk 依赖见各自的 package.json。其他 npm 依赖沿用各自许可证。
