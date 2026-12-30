# 极速过账

手机上玩的 CPA 弹珠竞速小游戏。赛道一条到底，固定 4 公里，和四个对手抢先冲线；题目改自注会真题，一道接一道，答多少算多少。选一条道，前方就升起光门：答对提速，连对越多越快；答错减速 5 秒看错因。竖屏、横屏都能玩。

纯静态网页，没有构建步骤，也没有后端。成绩和错题存在玩家自己的浏览器里。

## 部署到 GitHub Pages

1. 把这个文件夹里的所有文件放到仓库根目录并推送，隐藏文件 `.nojekyll` 也要带上。
2. 打开仓库的 Settings，进入 Pages。
3. Source 选 “Deploy from a branch”，分支选 `main`，目录选 `/ (root)`，保存。
4. 部署完成后，访问 `https://<用户名>.github.io/<仓库名>/`。

路径全部是相对路径，仓库叫什么名字都可以。

## 本地运行

直接双击 `index.html` 打不开（浏览器不允许这样加载模块），要起一个本地服务：

```bash
python3 -m http.server 8000
```

## 玩法

点答案换道，球穿过光门见分晓，路不断，下一题马上接上。先跑完 4 公里的赢。

提速：
- 每连对一题，看题速度和最高速度都涨一截，连对 8 题到顶；尾流、速度线和光效跟着变强。答错就从头攒。
- 答错会被泡泡裹住减速。光环套住球的瞬间点一下，每次省半秒，最多三次；三次全中，挣脱后直接起飞。

得分：
- 答得越快分越高，连对再加成。大约每七题来一道金题，分数翻倍。
- 超车、星星、空翻、彩蛋也给分，前三名有加成。
- 分数就是经验，用来升级。升到 2、3、5、7 级各解锁一颗新球，首页可以换。
- 每天三个小目标，各给 1000 分。

决策：
- 星星和答案常常不在一条道上，绕去吃还是直奔答案。
- 攒满六颗星星，用来冲刺，还是排除一个错误答案。
- 选中后再点一下是加注。答对立刻起飞，分数乘 1.5；答错，困得更久。

技巧：
- 倒数结束前 0.3 秒内点屏幕，完美起跑。
- 上滑跃起，够高处的星星（一颗算两颗），也能从别的球头上跳过去。
- 从断崖坠落时上滑，空翻一次，得一颗星星。
- 弯道走内侧，路更短。
- 跟在对手身后约一秒，尾流攒满后上滑，借力超车。
- 球和球会真的相撞：撞上去能把前面的顶开。

赛道每局随机生成，有急弯、连续弯、驼峰、俯冲、断崖、翻滚圈、螺旋翻滚和盘旋下降。下坡快，上坡慢。系统开了“减弱动态效果”时只出缓弯。

抽题规则：没见过的先出；刚见过的先歇几局；其余按权重随机，越久没见越容易来，连着答对的少来，上次答错的多来。一局大约 11 到 18 题，看答得多快。混合局共 240 题，前 16 局左右不重复，之后同一题至少隔 9 局；单科只有 40 题，前 2 局不重复，之后同一题至少隔 1 局。答错的题例外，会按 1、3、7 天特意回来，每局最多 3 道。

比赛里藏着彩蛋，不会提示。想看谜底，在 `game.js` 里搜 `egg(`。

## 文件

| 文件 | 内容 |
| --- | --- |
| `questions.js` | 题库，六科各 40 题。加题照着格式加一行即可，抽题会自动用上 |
| `track.js` | 赛道生成器。各种路段的长度和弯度都在 `KIND` 里 |
| `game.js` | 画面、镜头、配色和规则。速度、答错减速秒数、连对加成、分数、等级和对手强弱都在文件开头 |
| `fx.js` | 尾流、粒子、冲击波 |
| `style.css` | 界面，横屏布局在文件末尾 |
| `vendor/` | three.js r170（MIT） |
| `fonts/` | 得意黑的子集（OFL，按许可改名为 Race CPA）。只含游戏里用到的字，加了新题要按下面的办法重新取子集，否则新字会变成系统字体 |

## 加题后更新字体

先下载[得意黑](https://github.com/atelier-anchor/smiley-sans/releases)，再在本文件夹里运行：

```bash
pip install fonttools brotli
cat questions.js game.js index.html style.css > /tmp/chars.txt
pyftsubset SmileySans-Oblique.ttf --text-file=/tmp/chars.txt --unicodes=20-7E --layout-features='kern,tnum,ccmp,calt,locl' --flavor=woff2 --output-file=fonts/race.woff2
```

## 题目

240 道题改自网上公开的注会真题，年份标在题目上方。需要知道的几点：

- 来源是培训网站整理的考生回忆版，不是官方发布，原题和答案都可能有出入。
- 只选不用计算的题，少数取自多选题的一个考点。原题四个选项留三个，题干压短，解析重写。少数干扰项不够短或不成对，是补写的。
- 两个来源答案互相矛盾的题没有收。
- 还没有请专业人士审过。换教材后要复核，尤其是税法和经济法。
- 公开部署前，请自己确认题目的使用授权。

| 科目 | 来源 |
| --- | --- |
| 会计 | [2022 年](https://www.233.com/cpa/jingyan/202208/24134924322047.html)、[2023 年第一批](https://www.233.com/cpa/cpa/zhenti/202308/07163439241883.html)、[2023 年第二批](https://www.233.com/cpa/cpa/zhenti/202308/27202331988375.html)、[2023 年第三批](https://www.233.com/cpa/cpa/zhenti/202308/10144526733469.html)、[2023 年节选](https://www.hqwx.com/cpa-kaoshi/news/17121127677021.html)、[2024 年节选](https://www.hqwx.com/cpa-kaoshi/news/17244664911134.html) |
| 审计 | [2023 年 1 到 10 题](https://www.233.com/cpa/Audit/zhenti/202308/27112911677454.html)、[2023 年 11 到 20 题](https://www.233.com/cpa/Audit/zhenti/202308/27113706676404.html)、[2021 到 2023 年](https://www.hqwx.com/cpa-kaoshi/news/17152391919086.html)、[2023 年第三批](https://www.233.com/cpa/Audit/zhenti/202308/08172250733218.html)、[2023 年节选](https://www.hqwx.com/cpa-kaoshi/news/17126249852446.html) |
| 经济法 | [2023 年](https://www.hqwx.com/cpa-kaoshi/news/17127155947133.html)、[2023 年 8 月 25 日](https://www.233.com/cpa/Economic/zhenti/202308/08172031237544.html)、[2024 年](https://www.hqwx.com/cpa-kaoshi/news/17271465676671.html)、[2021 年](https://www.233.com/cpa/Economic/zhenti/202109/09092719517543.html)、[2022 年](https://www.hqwx.com/cpa-kaoshi/news/16837928526805.html)、[2019 到 2024 年节选](https://www.hqwx.com/cpa-kaoshi/news/17442513278223.html) |
| 税法 | [2023 年](https://www.hqwx.com/cpa-kaoshi/news/17132312794662.html)、[2024 年第一场](https://www.hqwx.com/cpa-kaoshi/news/17244676909770.html)、[2021 年第一场](https://www.233.com/cpa/tax/zhenti/202109/20160319491938.html)、[2021 年第二场](https://www.233.com/cpa/tax/zhenti/202109/15094328544323.html)、[2021 到 2022 年](https://www.hqwx.com/cpa-kaoshi/news/17158370631102.html)、[2023 年第二批](https://www.233.com/cpa/tax/zhenti/202308/08172143643815.html)、[2024 年第二批](https://www.hqwx.com/cpa-kaoshi/news/17272308633049.html) |
| 战略 | [2022 年](https://www.233.com/cpa/znfx/zhenti/202209/21112842193406.html)、[2023 年 1 到 10 题](https://www.233.com/cpa/znfx/zhenti/202308/27185956117549.html)、[2023 年 11 到 20 题](https://www.233.com/cpa/znfx/zhenti/202308/27190533961575.html)、[2022 年第二批](https://www.hqwx.com/cpa-kaoshi/news/16861943882854.html)、[2024 年](https://www.hqwx.com/cpa-kaoshi/news/17285277264380.html) |
| 财管 | [2022 年](https://www.hqwx.com/cpa-kaoshi/news/16837933464179.html)、[2022 年延考](https://www.233.com/cpa/Finance/zhenti/202209/24185459511690.html)、[2023 年](https://www.hqwx.com/cpa-kaoshi/news/17132316412894.html)、[2023 年第二批](https://www.233.com/cpa/Finance/zhenti/202308/27195541558626.html)、[2021 年](https://www.233.com/cpa/Finance/zhenti/202109/13092035582623.html)、[2023 年第三批](https://www.233.com/cpa/Finance/zhenti/202308/08172607735966.html)、[2024 年](https://www.hqwx.com/cpa-kaoshi/news/17276634332246.html) |
