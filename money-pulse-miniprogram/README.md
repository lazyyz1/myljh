# 小金宝微信小程序

面向年轻人的个人资金监控、个人微信账单整理、预算与财务成长工具。

## 运行

1. 使用微信开发者工具导入本目录。
2. AppID 为 `wxb71a8f3730e46508`。
3. 云开发环境为 `cloud1-d7gnmm8df227bf7e7`。
4. 编译后可在个人页启用云同步。

## 主要能力

- 总资产及分时、日 K、月 K 资金曲线
- 支出、收入、转账和账户余额联动
- 导入个人微信支付 CSV、TXT、XLSX 账单
- 根据交易对方和商品说明自动分类
- 使用交易单号和交易信息自动去重
- 金额统一四舍五入显示到小数点后一位
- 月度预算、消费排行、储蓄目标和智能提示
- 本地优先、离线可用的微信云同步

## 个人微信账单

微信不向普通小程序开放读取个人钱包全部交易记录的接口，因此不能在后台静默抓取个人账单。

使用流程：

1. 在微信中进入“我 > 服务 > 钱包 > 账单”。
2. 选择“常见问题 > 下载账单”，申请个人对账单。
3. 将收到的 CSV 或 Excel 文件保存到手机。
4. 在小程序账本页选择“导入微信账单”。
5. 小程序解析文件、自动分类、去重并展示导入结果。

账单文件仅用于个人账本整理，不接入商户收款回调，也不读取微信聊天或支付通知。

## 云函数

- `stateSync`：同步个人账本状态。

重新部署：

```powershell
& 'D:\ai\微信web开发者工具\cli.bat' cloud functions deploy --env cloud1-d7gnmm8df227bf7e7 --paths 'C:\Users\Administrator\Documents\my online\money-pulse-miniprogram\cloudfunctions\stateSync' --appid wxb71a8f3730e46508 --remote-npm-install --port 40421 --lang zh
```

## 校验

```powershell
node scripts/test-bill-import.js
node scripts/test-xlsx-import.js
node scripts/test-store.js
node scripts/test-cloud-sync.js
node scripts/validate.js
```
