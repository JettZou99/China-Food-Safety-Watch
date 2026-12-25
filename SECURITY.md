# 安全政策

## 适用范围

本项目是纯静态网站，没有后端、数据库或用户账号。可能的安全问题包括：

- 前端代码中的 XSS 等漏洞（例如数据中的恶意内容被当作 HTML 渲染）；
- GitHub Actions 工作流配置问题（例如权限过大、不安全地使用 PR 内容）；
- 依赖库中的已知漏洞；
- 数据中意外包含的个人隐私信息或其他敏感信息。

## 报告方式

**请不要在公开 Issue 中披露安全漏洞或个人隐私信息。**

请使用 GitHub 的 [私密漏洞报告](https://docs.github.com/zh/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)：在仓库页面点击 **Security → Report a vulnerability**。

> 维护者需在仓库 Settings → Code security 中开启 “Private vulnerability reporting”。如需提供邮箱等其他联系方式，请在此处补充。

报告时请说明：问题描述、复现步骤、影响范围，以及（如适用）涉及的文件或事件 ID。

## 处理流程

- 维护者会尽快确认收到报告；
- 核实后修复问题，并在修复发布后视情况公开说明；
- 涉及个人隐私的数据会从当前版本中移除。

## 密钥与凭证

本项目不需要、也不应包含任何 API Key、访问令牌或密码。GitHub Pages 部署使用 GitHub Actions 内置的 OIDC 权限，无需配置密钥。如果发现仓库中误提交了密钥，请立即报告，并尽快在对应平台吊销该密钥。

前端可公开访问的配置（如仓库地址、地图底图文件路径）不属于保密信息。
