const words: Record<string, [string, string]> = {
  "Install Carefolio": ["安裝 Carefolio", "安装 Carefolio"],
  "In Safari, tap Share, then Add to Home Screen.": [
    "在 Safari 點選「分享」，再選「加入主畫面」。",
    "在 Safari 中轻点“分享”，再选“添加到主屏幕”。",
  ],
  "Expand All": ["全部展開", "全部展开"],
  "Collapse All": ["全部收合", "全部折叠"],
  Urine: ["尿液檢查", "尿液检查"],
  "Urine FEME": ["尿液常規檢查 (FEME)", "尿液常规检查 (FEME)"],
  "Urine appearance": ["尿液外觀", "尿液外观"],
  Chemistry: ["化學檢查", "化学检查"],
  Microscopy: ["顯微鏡檢查", "显微镜检查"],
  "Casts, crystals and other findings": [
    "管型、結晶及其他發現",
    "管型、结晶及其他发现",
  ],
  "Check the urine findings against the original report.": [
    "請核對原始報告的尿液檢查結果。",
    "请核对原始报告的尿液检查结果。",
  ],
  "This group contains the Urine FEME panel.": [
    "此組別包含尿液常規檢查。",
    "此组别包含尿液常规检查。",
  ],
  Reference: ["參考值", "参考值"],
  Matches: ["相符", "相符"],
  Review: ["請核對", "请核对"],
  Normal: ["正常", "正常"],
  "Clear urine": ["清澈", "清澈"],
  Yellow: ["黃色", "黄色"],
  "Not Seen": ["未見", "未见"],
  Page: ["頁", "页"],
  Finding: ["結果", "结果"],
  "Slightly cloudy": ["微混濁", "微混浊"],
  Cloudy: ["混濁", "混浊"],
  Turbid: ["濁", "浊"],
  "Pale yellow": ["淡黃色", "淡黄色"],
  "Dark yellow": ["深黃色", "深黄色"],
  Amber: ["琥珀色", "琥珀色"],
  Colourless: ["無色", "无色"],
  Few: ["少量", "少量"],
  Moderate: ["中量", "中量"],
  Many: ["大量", "大量"],
  Trace: ["微量", "微量"],
  顏色: ["顏色", "颜色"],
  酸鹼值: ["酸鹼值", "酸碱值"],
  白細胞: ["白細胞", "白细胞"],
  亞硝酸鹽: ["亞硝酸鹽", "亚硝酸盐"],
  酮體: ["酮體", "酮体"],
  尿膽紅素: ["尿膽紅素", "尿胆红素"],
  尿膽元: ["尿膽元", "尿胆元"],
  蛋白質: ["蛋白質", "蛋白质"],
  紅血球: ["紅血球", "红血球"],
  表皮細胞: ["表皮細胞", "表皮细胞"],
  尿液檢查: ["尿液檢查", "尿液检查"],
  "Check ranges manually": ["請手動核對範圍", "请手动核对范围"],
  "Scan checkup reports": ["掃描健檢報告", "扫描体检报告"],
  "Checkup attachments": ["健檢附件", "体检附件"],
  "Send all members’ existing checkup PDFs and images to OpenAI, including personal details. API charges apply. Only scan authorized reports.":
    [
      "將所有會員現有的健檢 PDF 和圖片（包括個人資料）傳送至 OpenAI。會產生 API 費用。請只掃描已獲授權的報告。",
      "将所有会员现有的体检 PDF 和图片（包括个人信息）发送至 OpenAI。会产生 API 费用。请只扫描已获授权的报告。",
    ],
  "Matching tests without custom rules will use the printed ranges and statuses. Existing custom rules and saved checkups stay unchanged.":
    [
      "未設定自訂規則的相符項目將使用報告列出的範圍及狀態。已有規則與健檢紀錄保持不變。",
      "未设置自定义规则的匹配项目将使用报告列出的范围及状态。已有规则与体检记录保持不变。",
    ],
  "Stop scan": ["停止掃描", "停止扫描"],
  "Send to OpenAI and scan": ["傳送至 OpenAI 並掃描", "发送至 OpenAI 并扫描"],
  Scanning: ["掃描中", "扫描中"],
  "Scan complete": ["掃描完成", "扫描完成"],
  "Scan stopped": ["掃描已停止", "扫描已停止"],
  "Scan failed": ["掃描失敗", "扫描失败"],
  "Files scanned": ["已掃描檔案", "已扫描文件"],
  "Duplicate or unsupported": ["重複或不支援", "重复或不支持"],
  "Failed files": ["失敗檔案", "失败文件"],
  "Tests updated": ["已更新項目", "已更新项目"],
  "Existing rules": ["已有規則", "已有规则"],
  "Invalid tables": ["無效範圍表", "无效范围表"],
  "Using report ranges. Existing catalog rules are unchanged.": [
    "使用報告範圍。目錄規則保持不變。",
    "使用报告范围。目录规则保持不变。",
  ],
  "Saving adds these ranges to your catalog and sends the definition for admin review.":
    [
      "儲存後會將範圍加入您的目錄，並提交定義供管理員審核。",
      "保存后会将范围加入您的目录，并提交定义供管理员审核。",
    ],
  "Edited test or limits. Report ranges removed.": [
    "項目或界限已修改，已移除報告範圍。",
    "项目或界限已修改，已移除报告范围。",
  ],
  "Reference ranges": ["參考範圍", "参考范围"],
  Standard: ["標準", "标准"],
  "Custom ranges and statuses": ["自訂範圍與狀態", "自定义范围和状态"],
  "Add range": ["新增範圍", "添加范围"],
  "Chinese status": ["中文狀態", "中文状态"],
  "Upper boundary": ["上限條件", "上限条件"],
  Cutoff: ["分界值", "分界值"],
  Highlight: ["標示", "高亮"],
  "Enter cutoffs in increasing order. Each next range starts where the previous one ends.":
    [
      "請依遞增次序輸入分界值。每個範圍會自動接續上一個範圍。",
      "请按递增顺序输入分界值。每个范围会自动接续上一个范围。",
    ],
  "Enter a status for every range and strictly increasing cutoffs.": [
    "請為每個範圍輸入狀態，分界值必須依序遞增。",
    "请为每个范围输入状态，分界值必须依次递增。",
  ],
  Negative: ["陰性", "阴性"],
  Equivocal: ["不確定", "不确定"],
  Positive: ["陽性", "阳性"],
  Status: ["狀態", "状态"],
  "Report summary details": ["報告摘要詳情", "报告摘要详情"],
  "Test group": ["檢驗分組", "检验分组"],
  "All groups": ["所有分組", "所有分组"],
  Year: ["年份", "年份"],
  "All years": ["所有年份", "所有年份"],
  "Clear filters": ["清除篩選", "清除筛选"],
  "No results match these filters.": [
    "沒有符合篩選條件的結果。",
    "没有符合筛选条件的结果。",
  ],
  "User profile": ["個人資料", "个人资料"],
  "Bio-Name": ["個人姓名", "个人姓名"],
  DOB: ["出生日期", "出生日期"],
  Age: ["年齡", "年龄"],
  Sex: ["性別", "性别"],
  Female: ["女", "女"],
  Male: ["男", "男"],
  Intersex: ["雙性", "双性"],
  Other: ["其他", "其他"],
  Unknown: ["未知", "未知"],
  "Prefer not to say": ["不願透露", "不愿透露"],
  "Show NRIC": ["顯示身分證號碼", "显示身份证号码"],
  "Hide NRIC": ["隱藏身分證號碼", "隐藏身份证号码"],
  "Blood group": ["血型", "血型"],
  "Other blood group": ["其他血型", "其他血型"],
  "Save profile": ["儲存個人資料", "保存个人资料"],
  "Profile saved": ["已儲存個人資料", "已保存个人资料"],
  "Profile storage is not configured.": [
    "尚未設定個人資料儲存。",
    "尚未设置个人资料存储。",
  ],
  "Check your profile details.": ["請核對個人資料。", "请核对个人资料。"],
  "Auto-assign groups": ["自動分組", "自动分组"],
  "Tests assigned": ["已分組項目", "已分组项目"],
  "Groups created": ["新增分組數", "新增分组数"],
  肝炎血清學: ["肝炎血清學", "肝炎血清学"],
  "Test groups": ["檢驗分組", "检验分组"],
  Group: ["分組", "分组"],
  "Group name": ["分組名稱", "分组名称"],
  "Search groups": ["搜尋分組", "搜索分组"],
  "Add group": ["新增分組", "添加分组"],
  "Edit group": ["編輯分組", "编辑分组"],
  "Delete group": ["刪除分組", "删除分组"],
  Ungrouped: ["未分組", "未分组"],
  Optional: ["選填", "选填"],
  "This group already exists.": ["此分組已存在。", "此分组已存在。"],
  "This group no longer exists. Refresh and try again.": [
    "此分組已不存在，請重新整理後再試。",
    "此分组已不存在，请刷新后重试。",
  ],
  "Tests in this group will become ungrouped. All tests and checkup results will be kept.":
    [
      "此分組的檢驗項目將改為未分組。所有檢驗項目及健檢結果均會保留。",
      "此分组的检验项目将改为未分组。所有检验项目及体检结果均会保留。",
    ],
  血液學: ["血液學", "血液学"],
  一般生物化學: ["一般生物化學", "一般生物化学"],
  "Check against the report": ["請核對報告原文", "请核对报告原文"],
  "Existing value kept": ["已保留原有數值", "已保留原有数值"],
  "Check the summary measurements against the original report.": [
    "請核對摘要中的量度值與原始報告。",
    "请核对摘要中的测量值与原始报告。",
  ],
  "New test result": ["新增檢驗結果", "添加检验结果"],
  "Checkup summary": ["健檢摘要", "体检摘要"],
  Height: ["身高", "身高"],
  Weight: ["體重", "体重"],
  "Blood pressure": ["血壓", "血压"],
  Systolic: ["收縮壓", "收缩压"],
  Diastolic: ["舒張壓", "舒张压"],
  Pulse: ["脈搏", "脉搏"],
  "SpO₂": ["血氧飽和度", "血氧饱和度"],
  BMI: ["身體質量指數", "身体质量指数"],
  Calculated: ["自動計算", "自动计算"],
  Clear: ["清除", "清除"],
  "Add the pending test or clear it before saving.": [
    "請先加入或清除待新增的檢驗項目。",
    "请先添加或清除待添加的检验项目。",
  ],
  "Enter a measurement or add a test.": [
    "請輸入量度值或新增檢驗項目。",
    "请输入测量值或添加检验项目。",
  ],
  "Low must be at or below High.": ["下限不可高於上限。", "下限不可高于上限。"],
  "Catalog match": ["已配對目錄", "已匹配目录"],
  "Filled from catalog": ["由目錄補上", "已从目录补充"],
  "No catalog match": ["目錄中沒有此項目", "目录中没有此项目"],
  "Add new test": ["新增檢驗項目", "添加新检验项目"],
  "Add to catalog": ["加入目錄", "加入目录"],
  "Added · pending admin review": [
    "已加入 · 等待管理員審核",
    "已添加 · 等待管理员审核",
  ],
  "Added to demo": ["已加入示範表單", "已添加至演示表单"],
  "Check the unit and range manually. No unique catalog match.": [
    "無法唯一配對，請核對單位及參考範圍。",
    "无法唯一匹配，请核对单位和参考范围。",
  ],
  "Check the name, unit and limits above. Only the test definition goes to the admin for review.":
    [
      "請核對上方的名稱、單位和上下限。只會將檢驗定義交給管理員審核。",
      "请核对上方的名称、单位和上下限。只将检验定义提交给管理员审核。",
    ],
  "Pending tests": ["待審核項目", "待审核项目"],
  Approve: ["核准", "批准"],
  Dismiss: ["略過", "忽略"],
  "Import from checkups": ["從健檢紀錄匯入", "从体检记录导入"],
  Added: ["已新增", "已添加"],
  "Already included": ["已收錄", "已收录"],
  "Conflicting ranges": ["參考範圍不一致", "参考范围不一致"],
  Unrecognized: ["未辨識", "未识别"],
  Administration: ["管理中心", "管理中心"],
  "Admin sign in": ["管理員登入", "管理员登录"],
  ADMIN: ["管理員", "管理员"],
  "Back to Carefolio": ["返回 Carefolio", "返回 Carefolio"],
  "Current password": ["目前密碼", "当前密码"],
  "New password": ["新密碼", "新密码"],
  "Confirm password": ["確認密碼", "确认密码"],
  "Change password": ["更改密碼", "修改密码"],
  "Passwords do not match.": [
    "兩次輸入的密碼不一致。",
    "两次输入的密码不一致。",
  ],
  "Choose your password": ["設定新密碼", "设置新密码"],
  "Enter your temporary password as the current password.": [
    "請在目前密碼欄輸入臨時密碼。",
    "请在当前密码栏输入临时密码。",
  ],
  "Temporary password": ["臨時密碼", "临时密码"],
  "The user must change this password at next sign-in.": [
    "使用者下次登入時必須更改密碼。",
    "用户下次登录时必须修改密码。",
  ],
  "Password change required": ["必須更改密碼", "必须修改密码"],
  Users: ["使用者", "用户"],
  Tests: ["檢驗項目", "检验项目"],
  Role: ["角色", "角色"],
  "Search users": ["搜尋使用者", "搜索用户"],
  "Search tests": ["搜尋檢驗項目", "搜索检验项目"],
  "Add user": ["新增使用者", "添加用户"],
  "Edit user": ["編輯使用者", "编辑用户"],
  "Delete user": ["刪除使用者", "删除用户"],
  "Reset password": ["重設密碼", "重置密码"],
  "Edit test": ["編輯檢驗項目", "编辑检验项目"],
  "Delete test": ["刪除檢驗項目", "删除检验项目"],
  Edit: ["編輯", "编辑"],
  Delete: ["刪除", "删除"],
  "Permanently delete this user, their health records and all attachments?": [
    "永久刪除此使用者、健康紀錄及所有附件？",
    "永久删除此用户、健康记录和所有附件？",
  ],
  "Saved checkup results will stay unchanged.": [
    "已儲存的健檢結果將保留。",
    "已保存的体检结果将保留。",
  ],
  "Type the email to confirm": ["輸入電郵地址以確認", "输入邮箱地址以确认"],
  "Enter the exact email address.": [
    "請輸入完全相符的電郵地址。",
    "请输入完全匹配的邮箱地址。",
  ],
  "Test name": ["檢驗名稱", "检验名称"],
  "Translated name": ["翻譯名稱", "翻译名称"],
  "Low must not exceed high.": ["下限不得高於上限。", "下限不得高于上限。"],
  "Add from test catalog": ["從檢驗目錄新增", "从检验目录添加"],
  "Choose a test": ["選擇檢驗項目", "选择检验项目"],
  "No tests yet. Add a test to make it available in checkups.": [
    "尚無檢驗項目。新增後可在健檢紀錄中選用。",
    "暂无检验项目。添加后可在体检记录中选用。",
  ],
  "Test limit reached.": ["已達檢驗項目上限。", "已达检验项目上限。"],
  "Account deleted. Some files need server cleanup.": [
    "帳戶已刪除。部分檔案需在伺服器清理。",
    "账户已删除。部分文件需在服务器清理。",
  ],
  "Check your current password and choose a different password.": [
    "請核對目前密碼，並設定不同的新密碼。",
    "请核对当前密码，并设置不同的新密码。",
  ],
  "This test and unit already exist.": [
    "此檢驗項目與單位已存在。",
    "此检验项目与单位已存在。",
  ],
  "Check the name, email and password length.": [
    "請檢查姓名、電郵地址及密碼長度。",
    "请检查姓名、邮箱地址及密码长度。",
  ],
  "Edit treatment": ["編輯治療紀錄", "编辑治疗记录"],
  "Add treatment": ["新增治療", "添加治疗"],
  "Additional treatment": ["後續治療", "后续治疗"],
  "Remove treatment": ["移除治療", "移除治疗"],
  "Import treatment": ["匯入治療紀錄", "导入治疗记录"],
  Visits: ["就診次數", "就诊次数"],
  "Check the date and treatment for each visit.": [
    "請核對每次就診的日期和治療內容。",
    "请核对每次就诊的日期和治疗内容。",
  ],
  "Add another visit below or import a treatment document. Existing attachments are kept.":
    [
      "可在下方新增就診紀錄或匯入治療文件。原有附件會保留。",
      "可在下方添加就诊记录或导入治疗文件。原有附件会保留。",
    ],
  "This record changed. Reload before editing again.": [
    "這筆紀錄已變更。請重新載入後再編輯。",
    "这条记录已更改。请刷新后重新编辑。",
  ],
  "Edit checkup": ["編輯健檢紀錄", "编辑体检记录"],
  "Save changes": ["儲存變更", "保存更改"],
  "Add tests below or import another report. Existing attachments are kept.": [
    "可在下方新增檢驗項目，或匯入另一份報告。原有附件會保留。",
    "可在下方添加检验项目，或导入另一份报告。原有附件会保留。",
  ],
  "Import additional results": ["匯入更多檢驗結果", "导入更多检验结果"],
  "This checkup changed. Reload before editing again.": [
    "這筆健檢紀錄已變更。請重新載入後再編輯。",
    "这条体检记录已更改。请刷新后重新编辑。",
  ],
  "Delete this record and all its attachments permanently?": [
    "永久刪除此紀錄及所有附件？",
    "永久删除此记录和所有附件？",
  ],
  Overview: ["總覽", "总览"],
  Checkups: ["健康檢查", "健康检查"],
  Treatments: ["治療紀錄", "治疗记录"],
  Trends: ["趨勢", "趋势"],
  Checkup: ["健檢", "体检"],
  Treatment: ["治療", "治疗"],
  Close: ["關閉", "关闭"],
  Range: ["參考範圍", "参考范围"],
  Low: ["下限", "下限"],
  High: ["上限", "上限"],
  "Below range": ["偏低", "偏低"],
  "Above range": ["偏高", "偏高"],
  "In range": ["範圍內", "范围内"],
  "Add a checkup to see your results over time.": [
    "新增健檢紀錄即可查看結果趨勢。",
    "添加体检记录即可查看结果趋势。",
  ],
  "Add another result in the same unit to compare.": [
    "請新增相同單位的結果以作比較。",
    "请添加相同单位的结果进行比较。",
  ],
  "Bars scaled to observed values · ": [
    "圖表依測量值調整比例 · ",
    "图表按测量值调整比例 · ",
  ],
  " to ": [" 至 ", " 至 "],
  "Loading Carefolio…": ["正在載入 Carefolio…", "正在加载 Carefolio…"],
  "Unable to load records.": ["無法載入紀錄。", "无法加载记录。"],
  Retry: ["重試", "重试"],
  "Add record": ["新增紀錄", "添加记录"],
  "Recent records": ["最近紀錄", "最近记录"],
  "Checkups history": ["健檢紀錄", "体检记录"],
  "Treatments history": ["治療紀錄", "治疗记录"],
  "No matching records.": ["沒有符合的紀錄。", "没有匹配的记录。"],
  "No records yet.": ["尚無紀錄。", "暂无记录。"],
  "Sample account": ["示範帳戶", "演示账户"],
  "My account": ["我的帳戶", "我的账户"],
  Demo: ["示範", "演示"],
  Notifications: ["通知", "通知"],
  "Sign in": ["登入", "登录"],
  "Hello, ": ["你好，", "你好，"],
  "Here’s your health overview.": ["這是你的健康概況。", "这是你的健康概况。"],
  "Latest tests in range": ["最近健檢範圍內項目", "最近体检范围内项目"],
  "Latest checkup": ["最近健檢", "最近体检"],
  "View all": ["查看全部", "查看全部"],
  "Add your first checkup to compare results with the ranges on your report.": [
    "新增第一筆健檢紀錄，對照報告上的參考範圍。",
    "添加首条体检记录，对照报告上的参考范围。",
  ],
  "Results grouped by test and unit": [
    "依檢驗項目及單位分組",
    "按检验项目和单位分组",
  ],
  "Search ": ["搜尋", "搜索"],
  "Viewing sample data ·": ["正在查看示範資料 ·", "正在查看演示数据 ·"],
  "Sign in to save your records": ["登入以儲存紀錄", "登录以保存记录"],
  "Sign out": ["登出", "退出登录"],
  "No notifications yet.": ["尚無通知。", "暂无通知。"],
  "Mark all as read": ["全部標示為已讀", "全部标为已读"],
  "Delete this record and its attachment permanently?": [
    "永久刪除此紀錄和附件？",
    "永久删除此记录和附件？",
  ],
  "Delete record": ["刪除紀錄", "删除记录"],
  "Create account": ["建立帳戶", "创建账户"],
  "Sample records stay separate from your account.": [
    "示範紀錄與你的帳戶分開儲存。",
    "演示记录与个人账户分开保存。",
  ],
  "Full name": ["姓名", "姓名"],
  Email: ["電郵地址", "邮箱地址"],
  Password: ["密碼", "密码"],
  "At least 10 characters": ["至少 10 個字元", "至少 10 个字符"],
  "Sign in instead": ["改用登入", "改用登录"],
  "Choose a nonempty file up to 25 MB.": [
    "請選擇不超過 25 MB 的非空白檔案。",
    "请选择不超过 25 MB 的非空文件。",
  ],
  "Opening report…": ["正在開啟報告…", "正在打开报告…"],
  "Reading timed out. Try a smaller report or enter results manually.": [
    "讀取逾時。請選用較小的檔案或手動輸入。",
    "读取超时。请选用较小的文件或手动输入。",
  ],
  "No complete results found. Enter results manually or try a clearer report.":
    [
      "未找到完整結果。請手動輸入或使用更清晰的報告。",
      "未找到完整结果。请手动输入或使用更清晰的报告。",
    ],
  "Could not read this file. Try an unlocked PDF or a clear image, or enter results manually.":
    [
      "無法讀取。請使用未加密的 PDF、清晰圖片或手動輸入。",
      "无法读取。请使用未加密的 PDF、清晰图片或手动输入。",
    ],
  "Check entries and make sure each lower limit is at or below its upper limit.":
    [
      "請檢查各項數值，下限不得高於上限。",
      "请检查各项数值，下限不得高于上限。",
    ],
  "Sample mode · Changes last until you reload. Use fictional data.": [
    "示範模式 · 重新載入後變更會消失。請使用虛構資料。",
    "演示模式 · 刷新后更改会消失。请使用虚构数据。",
  ],
  "Discard extracted results and switch record type?": [
    "捨棄已擷取的結果並切換紀錄類型？",
    "放弃已提取的结果并切换记录类型？",
  ],
  "Import report": ["匯入報告", "导入报告"],
  Attachment: ["附件", "附件"],
  "PDF or image · English text · Up to 25 MB. Read on this device.": [
    "PDF 或圖片 · 繁體中文及英文 · 上限 25 MB。在本機辨識。",
    "PDF 或图片 · 简体中文及英文 · 上限 25 MB。在本机识别。",
  ],
  "Files stay in this browser.": [
    "檔案只會留在此瀏覽器。",
    "文件仅保留在此浏览器。",
  ],
  "The file uploads when you save.": [
    "儲存時才會上傳檔案。",
    "保存时才会上传文件。",
  ],
  "Choose a report": ["選擇報告", "选择报告"],
  "Choose a report or attach audio or video": [
    "選擇報告或附加音訊或影片",
    "选择报告或附加音频或视频",
  ],
  "PDF, image, audio or video up to 25 MB": [
    "PDF、圖片、音訊或影片，上限 25 MB",
    "PDF、图片、音频或视频，上限 25 MB",
  ],
  "Remove file and discard its extracted rows, including your changes?": [
    "移除檔案及擷取結果，包括你的修改？",
    "移除文件和提取结果，包括你的修改？",
  ],
  Cancel: ["取消", "取消"],
  Remove: ["移除", "移除"],
  "Only the first 12 pages were read. Check the remaining pages manually.": [
    "只讀取了前 12 頁。請手動檢查其餘頁面。",
    "仅读取了前 12 页。请手动检查其余页面。",
  ],
  "View extracted text": ["查看擷取文字", "查看提取文字"],
  "Page ": ["頁碼 ", "页码 "],
  "No text recognized": ["未辨識到文字", "未识别到文字"],
  "Report title": ["報告名稱", "报告名称"],
  "Illness or concern": ["疾病或症狀", "疾病或症状"],
  Date: ["日期", "日期"],
  "Clinic or provider": ["診所或醫療機構", "诊所或医疗机构"],
  "Test results": ["檢驗結果", "检验结果"],
  "Enter values and reference limits from the report.": [
    "請輸入報告中的數值及參考範圍。",
    "请输入报告中的数值和参考范围。",
  ],
  Test: ["項目", "项目"],
  Value: ["數值", "数值"],
  Unit: ["單位", "单位"],
  "Remove test": ["移除項目", "移除项目"],
  "Add test": ["新增項目", "添加项目"],
  "Treatment received": ["接受的治療", "接受的治疗"],
  Notes: ["備註", "备注"],
  "I checked the date, results, units and ranges against the original report.":
    [
      "我已對照原始報告，核對日期、結果、單位及參考範圍。",
      "我已对照原始报告，核对日期、结果、单位和参考范围。",
    ],
  "Save record": ["儲存紀錄", "保存记录"],
  "Reading page ": ["正在讀取頁面 ", "正在读取页面 "],
  "Reading image on page ": ["正在辨識圖片，頁碼 ", "正在识别图片，页码 "],
  " of ": [" / ", " / "],
  " matching results filled. Check for missing rows and transcription errors.":
    [
      " 項結果已填入。請核對有否遺漏或辨識錯誤。",
      " 项结果已填入。请检查是否有遗漏或识别错误。",
    ],
  "Email notifications": ["電郵通知", "邮件通知"],
  "Attachment storage": ["附件儲存位置", "附件存储位置"],
  Local: ["本機伺服器", "本地服务器"],
  "Email is not configured.": [
    "伺服器尚未設定電郵服務。",
    "服务器尚未配置邮件服务。",
  ],
  "Notify me when a record is added. Emails contain no report details.": [
    "新增紀錄時通知我。電郵不含報告詳情。",
    "添加记录时通知我。邮件不含报告详情。",
  ],
  "Send verification code": ["傳送驗證碼", "发送验证码"],
  "Verification code": ["驗證碼", "验证码"],
  "Enter the six-digit code sent to your email within 10 minutes.": [
    "請在 10 分鐘內輸入電郵中的六位數驗證碼。",
    "请在 10 分钟内输入邮件中的六位数验证码。",
  ],
  "Verify and enable": ["驗證並啟用", "验证并启用"],
  "Turn off email alerts": ["關閉電郵通知", "关闭邮件通知"],
  Enabled: ["已啟用", "已启用"],
  Off: ["已關閉", "已关闭"],
  MEMBER: ["會員", "会员"],
  VIEWER: ["唯讀", "只读"],
  "Invalid or expired code.": ["驗證碼錯誤或已過期。", "验证码错误或已过期。"],
  "Wait one minute before requesting another code.": [
    "請稍候一分鐘再索取驗證碼。",
    "请等一分钟再获取验证码。",
  ],
  "Email delivery failed.": ["電郵傳送失敗。", "邮件发送失败。"],
  "Check email and password.": [
    "請檢查電郵地址和密碼。",
    "请检查邮箱地址和密码。",
  ],
  "Email already registered.": ["此電郵地址已註冊。", "此邮箱地址已注册。"],
  "Unsupported file format.": ["不支援此檔案格式。", "不支持此文件格式。"],
  "Choose one file up to 25 MB.": [
    "請選擇一個不超過 25 MB 的檔案。",
    "请选择一个不超过 25 MB 的文件。",
  ],
  "Check your entries and reference ranges.": [
    "請檢查輸入資料和參考範圍。",
    "请检查输入数据和参考范围。",
  ],
  "Request failed. Please try again.": [
    "請求失敗，請再試。",
    "请求失败，请重试。",
  ],
  "Unable to complete the request.": ["無法完成請求。", "无法完成请求。"],
  " saved · ": ["已儲存 · ", "已保存 · "],
  " added": [" 已新增", " 已添加"],
  "Annual health screening": ["年度健康檢查", "年度健康检查"],
  "Greenfield Medical Center": ["綠田醫療中心", "绿田医疗中心"],
  "Seasonal allergies": ["季節性過敏", "季节性过敏"],
  "Westside Clinic": ["西區診所", "西区诊所"],
  "Prescription review": ["處方覆核", "处方复核"],
  "Lower back pain": ["下背痛", "下背痛"],
  "Oak Physiotherapy": ["橡樹物理治療中心", "橡树物理治疗中心"],
  "Physiotherapy session": ["物理治療", "物理治疗"],
  "Routine blood work": ["常規血液檢查", "常规血液检查"],
  "Initial assessment": ["初步評估", "初步评估"],
  "Blood panel": ["血液檢驗", "血液检验"],
  Glucose: ["血糖", "血糖"],
  "Total cholesterol": ["總膽固醇", "总胆固醇"],
  Hemoglobin: ["血紅素", "血红蛋白"],
  "Vitamin D": ["維他命 D", "维生素 D"],
  "On device": ["本機辨識", "本机识别"],
  "Attach only": ["只加附件", "仅添加附件"],
  "OpenAI Vision is not configured.": [
    "伺服器尚未設定 OpenAI Vision。",
    "服务器尚未配置 OpenAI Vision。",
  ],
  "Reading with OpenAI Vision…": [
    "正在使用 OpenAI Vision 辨識…",
    "正在使用 OpenAI Vision 识别…",
  ],
  "Choose a PDF, JPEG, PNG or WebP file.": [
    "請選擇 PDF、JPEG、PNG 或 WebP 檔案。",
    "请选择 PDF、JPEG、PNG 或 WebP 文件。",
  ],
  "Send the entire file, including any personal details, to OpenAI for transcription. API charges may apply. Use only authorized documents. Nothing is saved to your account until you save the record.":
    [
      "完整檔案及其中的個人資料將傳送至 OpenAI 進行辨識，可能產生 API 費用。請只使用獲授權的文件。確認儲存後才會加入帳戶。",
      "完整文件及其中的个人信息将发送至 OpenAI 进行识别，可能产生 API 费用。请只使用已获授权的文件。确认保存后才会加入账户。",
    ],
  "Send to OpenAI and extract": [
    "傳送至 OpenAI 並擷取",
    "发送至 OpenAI 并提取",
  ],
  "Check manually · not imported": [
    "請手動核對 · 未匯入",
    "请手动核对 · 未导入",
  ],
  "I checked every captured field against the original document.": [
    "我已對照原始文件，核對所有擷取欄位。",
    "我已对照原始文件，核对所有提取字段。",
  ],
  "Check the visit details against the original. Fill in any missing fields.": [
    "請對照原始文件核對就診資料並補充缺漏。",
    "请对照原始文件核对就诊信息并补充缺漏。",
  ],
  "Too many captures. Wait a minute and retry.": [
    "請求過多。請等一分鐘再試。",
    "请求过多。请等一分钟再试。",
  ],
  "Vision capture failed. Try local capture or enter the record manually.": [
    "辨識失敗。請改用本機辨識或手動輸入。",
    "识别失败。请改用本机识别或手动输入。",
  ],
};
const saved = localStorage.getItem("carefolio.language");
export const language =
  saved === "zh-Hant" || saved === "zh-Hans" ? saved : "en";
document.documentElement.lang = language;
document.title =
  "Carefolio · " +
  (language === "en"
    ? "Personal health"
    : language === "zh-Hant"
      ? "個人健康"
      : "个人健康");
export function t(text: string) {
  return language === "en"
    ? text
    : (words[text]?.[language === "zh-Hant" ? 0 : 1] ?? text);
}
export function bilingual(text: string) {
  const zh = words[text]?.[language === "zh-Hans" ? 1 : 0];
  return zh && zh !== text ? text + "/" + zh : text;
}
// Threshold captions use 下限/上限. Status badges describe the measured value.
const resultTerms: Record<string, [string, string]> = {
  Low: words["Below range"],
  High: words["Above range"],
  Clear: words["Clear urine"],
  Reactive: ["反應性", "反应性"],
  "Non-Reactive": ["非反應性", "非反应性"],
  Abnormal: ["異常", "异常"],
  Borderline: ["臨界", "临界"],
  Detected: ["檢出", "检出"],
  "Not Detected": ["未檢出", "未检出"],
};
for (const key of [
  "In range",
  "Matches",
  "Review",
  "Negative",
  "Equivocal",
  "Positive",
  "Normal",
  "Trace",
  "Yellow",
  "Not Seen",
  "Slightly cloudy",
  "Cloudy",
  "Turbid",
  "Pale yellow",
  "Dark yellow",
  "Amber",
  "Colourless",
  "Few",
  "Moderate",
  "Many",
])
  resultTerms[key] = words[key];
export function resultLabel(raw: string, translation = "") {
  const label = raw.trim(),
    lower = label.toLowerCase();
  const key =
    Object.keys(resultTerms).find(
      (k) => k.toLowerCase() === lower || resultTerms[k].includes(label),
    ) ?? (label === "可疑" ? "Equivocal" : undefined);
  const english = key ?? label;
  const supplied = translation.trim();
  const script = language === "zh-Hans" ? 1 : 0;
  const translated = Object.values(resultTerms).find((pair) =>
    pair.includes(supplied),
  );
  const chinese =
    supplied && supplied !== label
      ? (translated?.[script] ?? supplied)
      : label === "可疑"
        ? label
        : key
          ? resultTerms[key][script]
          : "";
  if (!chinese || english === chinese) return label;
  return /\p{Script=Han}/u.test(english) && !/\p{Script=Han}/u.test(chinese)
    ? chinese + "/" + english
    : english + "/" + chinese;
}
export function notice(text: string) {
  const match = /^(Checkup|Treatment) saved · (.*)$/s.exec(text);
  return match ? t(match[1]) + t(" saved · ") + match[2] : t(text);
}
