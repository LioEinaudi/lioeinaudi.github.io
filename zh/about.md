---
layout: page
title: 关于
description: 关于赵锦彬（Lio Einaudi）——推理系统工程师，聚焦 vLLM GPU 算子调优、编译器图优化与确定性推理。
permalink: /zh/about/
lang: zh
translation_url: /about/
---

{%- assign build_time = site.time | date: "%s" -%}
<img class="about-avatar" width="136" height="136" src="{{ '/assets/avatar.jpg' | relative_url }}?v={{ site.github.build_revision | default: build_time | url_encode }}" alt="赵锦彬" />

我是**赵锦彬**，网名 **Lio Einaudi**。我做 LLM 与多模态推理系统研究——GPU kernel、AI 编译器图优化、确定性推理。开源工作主要在 [vLLM](https://github.com/vllm-project/vllm/pulls?q=author%3ALioEinaudi)。

---

## 实习经历

- **NIO（蔚来）** — 推理系统研究实习生，2026 年 11 月 30 日至今。
- **Dexmal（原力灵机）**，具身智能创业公司 — AI Infra 算法实习生，2026 年 6 月 10 日至 11 月 23 日。

---

## 开源贡献

**[vLLM](https://github.com/vllm-project/vllm/pulls?q=author%3ALioEinaudi)** — batch-invariant 确定性推理性能与正确性（6 个 PR 合入 `main`）：

- **端到端图执行优化**（[#57586](https://github.com/vllm-project/vllm/pull/57586)）：在 RTX PRO 6000 上将 Qwen3-1.7B/4B/8B 的整批生成延迟降低 **54.2%–63.6%**，相对普通推理的额外延迟从 **128%–195% 降至 4%–7%**——为支持的 batch-invariant 配置启用 breakable CUDA Graph，在捕获时按真实 `M` 选择矩阵乘配置，避开 `torch.compile` 追踪阶段用占位 `M` 固化配置的问题。
- **算子调优与多卡扩展**（[#53247](https://github.com/vllm-project/vllm/pull/53247)、[#57456](https://github.com/vllm-project/vllm/pull/57456)、[#58495](https://github.com/vllm-project/vllm/pull/58495)）：在 H20 上将 Qwen3-1.7B 的 batch 8 端到端延迟降低 **29.4%**（吞吐 +3.4%），在 RTX 4090D 上降低 **23.0%**（吞吐 +12.0%），并将双卡 RTX PRO 6000 上 Qwen3-8B 的整批生成延迟从 **3.00s 降至 1.33s**——在跨 batch 位级一致约束下，在 H20、RTX 4090D 和 RTX PRO 6000 上按 M 分桶调优 Triton persistent matmul，并为 Blackwell SM120 补充 TP=2/4/8 的分片形状（[#53247 调优笔记](/zh/2026/08/30/cutting-the-determinism-tax.html)）。
- **正确性与测试修复**（[#56377](https://github.com/vllm-project/vllm/pull/56377)、[#53692](https://github.com/vllm-project/vllm/pull/53692)）：在 RTX PRO 6000 TP=4 复现中将采样 token logprob 的不一致数从 **1522/1536 降至 0**，并在同引擎 A/B 对照中把 GLM-4-9B-Chat 从 59/64 修到 **64/64**（RTX PRO 6000 上 `test_batch_invariance.py` 全部 **19** 项用例通过）——在 batch-invariant 模式下禁用不兼容的 SP/async TP 并用 TP=4 验证修复，集成社区 @Evangade 的 token ID 前缀补丁（[#43317](https://github.com/vllm-project/vllm/pull/43317)），补充 GLM-4/Phi-4 验证与文档（[#53692 排查笔记](/zh/2026/11/25/glm-4-token-prefix.html)）。

---

## 项目

- **[ShardQ](https://github.com/LioEinaudi/shardq-public)** — 面向可抢占 GPU 队列的共享文件系统多模态评测调度器，支持 `lmms-eval` 后端、原子 `mkdir` 抢锁、权重常驻显存、故障二分隔离与全覆盖合并校验（[设计笔记](/zh/2026/11/26/shardq-retryable-evaluation.html)）。
- **[GEMM-optimization](https://github.com/LioEinaudi/GEMM-optimization)** — CUDA FP32 GEMM 优化实践，涵盖循环展开、共享内存分块、寄存器分块、基准测试与 Nsight 性能剖析。
- **[CUDA PointPillars Preprocessing](https://github.com/LioEinaudi/CUDA-Accelerated-LiDAR-PointPillars-Preprocessing)** — C++/CUDA PointPillars 激光雷达点云预处理流水线，实现 KITTI 读取、CUDA 范围过滤、Pillar 散射、BEV 伪图像生成与测试。

---

## 教育经历

- **中央民族大学** — 计算机科学与技术，2028 届。

---

## 获奖

- **IEEEXtreme 20.0** — 全球排名 35/8683，2026。
- **IEEEXtreme 19.0** — 全球排名 1018/8169，2025。
- **蓝桥杯全国软件大赛** — C/C++ 大学 A 组 全国三等奖，2025。

---

## 工作之外

中长跑、钢琴、《进击的巨人》。

---

## 联系方式

- GitHub：[@LioEinaudi](https://github.com/LioEinaudi)
- 邮箱：[Jinbin.Zhao.Dev@gmail.com](mailto:Jinbin.Zhao.Dev@gmail.com)
