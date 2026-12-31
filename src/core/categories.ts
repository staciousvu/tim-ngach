import { lang as mine, tr } from './lang.ts'
import { COUNTRIES } from './places.ts'

/** Cây thể loại nhiều cấp. Tên lấy từ danh sách của chủ app; en và vi là chữ dùng để tìm trên YouTube. */
export interface Category { id: string; name: string; en: string; vi: string; general: boolean }
export interface Group { group: string; items: Node[] }
export type Node = Category | Group
export const isGroup = (n: Node): n is Group => 'group' in n
/** Tên hiện trên màn hình. Mã của thể loại chính là tên tiếng Anh. */
export const nodeName = (n: Node) => isGroup(n) ? tr(n.group) : mine() === 'en' ? n.id : n.name
const c = (id: string, name: string, en: string, vi: string, general = false): Category => ({ id, name, en, vi, general })
const g = (group: string, items: Node[]): Group => ({ group, items })

export const TREE: Group[] = [
  g("Khoa học và kiến thức", [
    c("Science", "Khoa học", "science", "khoa học", true),
    g("Khoa học tự nhiên", [
      c("Physics", "Vật lý", "physics", "vật lý"),
      c("Chemistry", "Hóa học", "chemistry", "hóa học"),
      c("Biology", "Sinh học", "biology", "sinh học"),
      c("Math", "Toán học", "math", "toán học"),
      c("Earth sciences", "Khoa học Trái Đất", "earth sciences", "khoa học trái đất"),
      c("Environment", "Môi trường", "environment", "môi trường"),
      c("Weather", "Thời tiết", "weather", "thời tiết"),
      c("Space & exploration", "Không gian & khám phá", "space and exploration", "không gian khám phá"),
      c("Future & discoveries", "Tương lai & khám phá", "future and discoveries", "tương lai khám phá"),
      c("Anomalies and alternative science", "Hiện tượng bất thường & khoa học thay thế", "unexplained anomalies", "hiện tượng bất thường"),
    ]),
    g("Con người và xã hội", [
      c("Social sciences", "Khoa học xã hội", "social sciences", "khoa học xã hội", true),
      c("History", "Lịch sử", "history", "lịch sử"),
      c("Geography", "Địa lý, đất nước", "geography", "địa lý, đất nước"),
      c("Psychology", "Tâm lý học", "psychology", "tâm lý học"),
      c("Philosophy", "Triết học", "philosophy", "triết học"),
      c("Stoicism", "Chủ nghĩa khắc kỷ", "stoicism", "chủ nghĩa khắc kỷ"),
      c("Language", "Ngôn ngữ", "language", "ngôn ngữ"),
    ]),
    g("Kỹ thuật và công trình", [
      c("Engineering", "Kỹ thuật", "engineering", "kỹ thuật", true),
      c("Architecture", "Kiến trúc", "architecture", "kiến trúc"),
      c("Infrastructure", "Cơ sở hạ tầng", "infrastructure", "cơ sở hạ tầng"),
      c("Robotics", "Robot học", "robotics", "robot học"),
    ]),
  ]),
  g("Công nghệ", [
    c("Tech", "Công nghệ", "tech", "công nghệ", true),
    g("Máy tính và lập trình", [
      c("Computers", "Máy tính", "computers", "máy tính", true),
      c("Software", "Phần mềm", "software", "phần mềm"),
      c("Programming", "Lập trình", "programming", "lập trình"),
      c("Artificial intelligence", "Trí tuệ nhân tạo", "artificial intelligence", "trí tuệ nhân tạo"),
      c("Data science", "Khoa học dữ liệu", "data science", "khoa học dữ liệu"),
      c("Hacking", "Hack / an ninh mạng", "hacking", "an ninh mạng"),
    ]),
    g("Thiết bị và ứng dụng", [
      c("Tech gadgets", "Thiết bị công nghệ", "tech gadgets", "thiết bị công nghệ"),
      c("Mobile apps", "Ứng dụng di động", "mobile apps", "ứng dụng di động"),
      c("Virtual reality", "Thực tế ảo", "virtual reality", "thực tế ảo"),
    ]),
  ]),
  g("Kinh doanh và tài chính", [
    c("Business", "Kinh doanh", "business", "kinh doanh", true),
    g("Tiền bạc và đầu tư", [
      c("Investing", "Đầu tư", "investing", "đầu tư", true),
      c("Personal finance", "Tài chính cá nhân", "personal finance", "tài chính cá nhân"),
      c("Cryptocurrency", "Tiền điện tử", "cryptocurrency", "tiền điện tử"),
      c("Commodity investing", "Đầu tư hàng hóa", "commodity investing", "đầu tư hàng hóa"),
      c("Real estate", "Bất động sản", "real estate", "bất động sản"),
      c("Insurance", "Bảo hiểm", "insurance", "bảo hiểm"),
    ]),
    g("Kiếm tiền online", [
      c("Online business", "Kinh doanh online", "online business", "kinh doanh online", true),
      c("E-commerce", "Thương mại điện tử", "e-commerce", "thương mại điện tử"),
      c("Affiliate marketing", "Tiếp thị liên kết", "affiliate marketing", "tiếp thị liên kết"),
    ]),
    g("Theo ngành", [
      c("Small business", "Doanh nghiệp nhỏ", "small business", "doanh nghiệp nhỏ"),
      c("Retail business", "Kinh doanh bán lẻ", "retail business", "kinh doanh bán lẻ"),
      c("Automotive business", "Kinh doanh ô tô", "automotive business", "kinh doanh ô tô"),
      c("EV car business", "Kinh doanh xe điện", "ev car business", "kinh doanh xe điện"),
      c("Aerospace business", "Kinh doanh hàng không vũ trụ", "aerospace business", "kinh doanh hàng không vũ trụ"),
      c("Healthcare industry", "Ngành y tế", "healthcare industry", "ngành y tế"),
      c("Agriculture", "Nông nghiệp", "agriculture", "nông nghiệp"),
    ]),
    g("Công ty lớn và giới giàu", [
      c("Major companies", "Các công ty lớn", "major companies", "các công ty lớn"),
      c("Elon Musk & Tesla", "Elon Musk & Tesla", "elon musk and tesla", "elon musk tesla"),
      c("Luxury", "Xa xỉ phẩm", "luxury", "xa xỉ phẩm"),
      c("Philanthropy", "Từ thiện", "philanthropy", "từ thiện"),
    ]),
  ]),
  g("Tin tức và xã hội", [
    g("Tin tức", [
      c("News", "Tin tức", "news", "tin tức", true),
      c("Breaking news", "Tin nóng / tin mới nhất", "breaking news", "tin nóng"),
      c("Investigative journalism", "Báo chí điều tra", "investigative journalism", "báo chí điều tra"),
      c("Disaster and accidents", "Thảm họa & tai nạn", "disaster and accidents", "thảm họa tai nạn"),
    ]),
    g("Chính trị", [
      c("Politics", "Chính trị", "politics", "chính trị", true),
      c("USA politics", "Chính trị Mỹ", "usa politics", "chính trị mỹ"),
      c("European politics", "Chính trị châu Âu", "european politics", "chính trị châu âu"),
      c("UK migration & politics", "Di cư & chính trị Anh", "uk immigration politics", "di cư chính trị anh"),
      c("Geopolitics", "Địa chính trị", "geopolitics", "địa chính trị"),
      c("Government", "Chính phủ", "government", "chính phủ"),
    ]),
    g("Quân sự", [
      c("Military", "Quân sự", "military", "quân sự", true),
      c("Navy", "Hải quân", "navy", "hải quân"),
      c("Guns", "Súng", "guns", "súng"),
    ]),
    g("Xã hội và văn hóa", [
      c("Society", "Xã hội", "society", "xã hội", true),
      c("Culture", "Văn hóa", "culture", "văn hóa"),
      c("Activism", "Hoạt động xã hội / đấu tranh vì quyền lợi", "activism", "hoạt động xã hội"),
      c("Woke people", "Văn hóa “woke”", "woke culture", "văn hóa woke"),
    ]),
  ]),
  g("Vụ án và tội phạm", [
    c("Crime", "Tội phạm", "crime", "tội phạm", true),
    c("Unsolved mysteries", "Bí ẩn chưa lời giải", "unsolved mysteries", "bí ẩn chưa lời giải"),
    c("Crime interrogations", "Thẩm vấn tội phạm", "crime interrogations", "thẩm vấn tội phạm"),
    c("Court cases & legal proceedings", "Vụ án & quy trình pháp lý", "court cases", "vụ án quy trình pháp lý"),
    c("Investigative documentaries", "Phim tài liệu điều tra", "investigative documentaries", "phim tài liệu điều tra"),
    c("Police bodycam", "Camera cảnh sát", "police bodycam", "camera cảnh sát"),
    c("911 calls", "Cuộc gọi khẩn cấp 911", "911 calls", "cuộc gọi khẩn cấp 911"),
    c("Dashcam footage", "Video camera hành trình", "dashcam footage", "video camera hành trình"),
  ]),
  g("Kể chuyện và bí ẩn", [
    g("Truyện kể", [
      c("Horror stories", "Truyện kinh dị", "horror stories", "truyện kinh dị"),
      c("Sci-fi stories", "Truyện khoa học viễn tưởng", "sci-fi stories", "truyện khoa học viễn tưởng"),
      c("Reddit stories", "Kể chuyện Reddit", "reddit stories", "kể chuyện reddit"),
      c("Cheating stories", "Câu chuyện ngoại tình", "cheating stories", "câu chuyện ngoại tình"),
      c("Life stories", "Câu chuyện cuộc đời", "life stories", "câu chuyện cuộc đời"),
      c("Disaster stories", "Câu chuyện thảm họa", "disaster stories", "câu chuyện thảm họa"),
    ]),
    g("Huyền bí và dân gian", [
      c("Paranormal", "Hiện tượng huyền bí", "paranormal", "hiện tượng huyền bí"),
      c("Urban legends", "Truyền thuyết đô thị", "urban legends", "truyền thuyết đô thị"),
      c("Myths and folktales", "Thần thoại & truyện dân gian", "myths and folktales", "thần thoại truyện dân gian"),
      c("Folklore", "Văn hóa dân gian", "folklore", "văn hóa dân gian"),
    ]),
    g("Văn thơ", [
      c("Literature", "Văn học", "literature", "văn học"),
      c("Poetry", "Thơ ca", "poetry", "thơ ca"),
    ]),
  ]),
  g("Sức khỏe", [
    c("Health", "Sức khỏe", "health", "sức khỏe", true),
    g("Y học và bệnh lý", [
      c("Medicine", "Y học", "medicine", "y học", true),
      c("Conditions and diseases", "Bệnh lý & tình trạng sức khỏe", "conditions and diseases", "bệnh lý tình trạng sức khỏe"),
      c("Alternative medicine", "Y học thay thế", "alternative medicine", "y học thay thế"),
      c("Addiction", "Nghiện (ma túy, rượu, hành vi…)", "addiction", "nghiện"),
      c("Tobacco", "Thuốc lá", "tobacco", "thuốc lá"),
    ]),
    g("Tinh thần", [
      c("Mental health", "Sức khỏe tinh thần", "mental health", "sức khỏe tinh thần"),
      c("Meditation", "Thiền", "meditation", "thiền"),
    ]),
    g("Ăn uống và vóc dáng", [
      c("Nutrition", "Dinh dưỡng", "nutrition", "dinh dưỡng"),
      c("Weight loss", "Giảm cân", "weight loss", "giảm cân"),
      c("Fitness", "Thể hình", "fitness", "thể hình"),
    ]),
    g("Theo giới tính và tuổi", [
      c("Men's health", "Sức khỏe nam giới", "men's health", "sức khỏe nam giới"),
      c("Women's health", "Sức khỏe phụ nữ", "women's health", "sức khỏe phụ nữ"),
      c("Reproductive health", "Sức khỏe sinh sản", "reproductive health", "sức khỏe sinh sản"),
      c("Aging", "Lão hóa", "aging", "lão hóa"),
      c("Longevity", "Tuổi thọ / sống lâu", "longevity", "tuổi thọ"),
    ]),
  ]),
  g("Phát triển bản thân và niềm tin", [
    g("Phát triển bản thân", [
      c("Self improvement", "Phát triển bản thân", "self improvement", "phát triển bản thân", true),
      c("Motivational videos", "Video truyền động lực", "motivational videos", "video truyền động lực"),
      c("Law of attraction", "Luật hấp dẫn", "law of attraction", "luật hấp dẫn"),
    ]),
    g("Tôn giáo", [
      c("Religion", "Tôn giáo", "religion", "tôn giáo", true),
      g("Cơ đốc giáo", [
        c("Christianity", "Cơ đốc giáo", "christianity", "cơ đốc giáo", true),
        c("Christian prayer", "Cầu nguyện Cơ đốc", "christian prayer", "cầu nguyện cơ đốc"),
        c("Christian end of time", "Ngày tận thế (theo Cơ đốc giáo)", "end times prophecy", "ngày tận thế"),
        c("Quiz about Christianity", "Đố vui về Cơ đốc giáo", "quiz about christianity", "đố vui về cơ đốc giáo"),
      ]),
      c("Islam", "Hồi giáo", "islam", "hồi giáo"),
      c("Hindu", "Ấn Độ giáo", "hinduism", "ấn độ giáo"),
      c("Zen prayer", "Thiền / cầu nguyện", "zen meditation", "thiền"),
    ]),
    g("Tâm linh", [
      c("Spirituality", "Tâm linh", "spirituality", "tâm linh", true),
      c("Horoscopes", "Tử vi", "horoscopes", "tử vi"),
    ]),
  ]),
  g("Giải trí", [
    c("Recreation", "Giải trí", "recreation activities", "giải trí", true),
    g("Người nổi tiếng", [
      c("Celebrity", "Người nổi tiếng", "celebrity", "người nổi tiếng", true),
      c("Movie star news & gossip", "Tin tức & drama sao phim", "movie star news and gossip", "tin tức drama sao phim"),
      c("Pop news & gossip", "Tin tức & drama pop", "pop news and gossip", "tin tức drama pop"),
      c("Rap news & gossip", "Tin tức & drama rap", "rap news and gossip", "tin tức drama rap"),
      c("70,80,90's celebrity news & gossip", "Tin tức & drama người nổi tiếng thập niên 70, 80, 90", "70s 80s 90s celebrities", "người nổi tiếng thập niên 80 90"),
      c("P Diddy scandal", "Scandal P Diddy", "p diddy scandal", "scandal p diddy"),
      c("Royalty", "Hoàng gia", "royalty", "hoàng gia"),
    ]),
    g("Phim, truyền hình, sân khấu", [
      c("Movies", "Phim ảnh", "movies", "phim ảnh"),
      c("Television", "Truyền hình", "television", "truyền hình"),
      c("Reality TV", "Truyền hình thực tế", "reality tv", "truyền hình thực tế"),
      c("Fan edits", "Video fan edit", "fan edit", "video fan edit"),
      c("Radio", "Radio", "radio", "radio"),
      c("Theatre", "Sân khấu kịch", "theatre", "sân khấu kịch"),
      c("Performing arts", "Nghệ thuật biểu diễn", "performing arts", "nghệ thuật biểu diễn"),
    ]),
    g("Hoạt hình và truyện tranh", [
      c("Animation", "Hoạt hình", "animation", "hoạt hình", true),
      c("Cartoon", "Hoạt hình", "cartoon", "hoạt hình"),
      c("Anime", "Anime (hoạt hình Nhật)", "anime", "anime"),
      c("Anime comic dubs", "Lồng tiếng truyện tranh anime", "manga dub", "lồng tiếng truyện tranh anime"),
      c("Comics", "Truyện tranh", "comics", "truyện tranh"),
      c("Skibidi Toilet", "Skibidi Toilet", "skibidi toilet", "skibidi toilet"),
      c("The Amazing Digital Circus", "The Amazing Digital Circus", "the amazing digital circus", "the amazing digital circus"),
    ]),
    g("Hài hước và viral", [
      c("Humor & comedy", "Hài hước", "humor and comedy", "hài hước", true),
      c("Funny moments", "Khoảnh khắc hài hước", "funny moments", "khoảnh khắc hài hước"),
      c("Fail videos", "Video thất bại / hài hước", "fail videos", "video thất bại"),
      c("Memes", "Meme", "memes", "meme"),
      c("Viral videos", "Video viral", "viral videos", "video viral"),
      c("Karen moments", "Khoảnh khắc “Karen” (khách hàng khó tính)", "karen moments", "khoảnh khắc karen"),
      c("Satisfying videos", "Video “đã mắt”", "satisfying videos", "video đã mắt"),
    ]),
    g("Internet và YouTuber", [
      c("Internet culture", "Văn hóa Internet", "internet culture", "văn hóa internet", true),
      c("Internet controversies", "Drama / tranh cãi trên mạng", "internet controversies", "drama mạng"),
      c("Streamers", "Streamer", "streamers", "streamer"),
      c("Vlogs", "Vlog", "vlogs", "vlog"),
      c("Popular YouTubers reacts to", "YouTuber nổi tiếng reaction", "youtubers react", "youtuber reaction"),
      c("YouTube challenge videos", "Video thử thách YouTube", "youtube challenge videos", "video thử thách youtube"),
      c("YouTube faceless / TikTok pages", "Kênh faceless / TikTok", "faceless youtube channel", "kênh youtube faceless"),
    ]),
    g("Đố vui", [
      c("Quiz", "Đố vui", "quiz", "đố vui", true),
      c("Puzzles", "Câu đố", "puzzles", "câu đố"),
      c("Quiz about pop music", "Đố vui nhạc pop", "quiz about pop music", "đố vui nhạc pop"),
    ]),
  ]),
  g("Âm nhạc và âm thanh", [
    c("Music", "Âm nhạc", "music", "âm nhạc", true),
    g("Nhạc", [
      c("Music video", "MV âm nhạc", "music video", "mv âm nhạc"),
      c("Lyric video", "Video lời bài hát", "lyric video", "video lời bài hát"),
      c("Covers", "Cover (hát lại / remake)", "cover songs", "cover nhạc"),
      c("K-pop", "Nhạc K-pop", "k-pop", "nhạc k-pop"),
      c("Instrumentals & beats", "Nhạc nền / beat", "instrumentals and beats", "nhạc nền"),
      c("Sped up or down music", "Nhạc tăng/giảm tốc", "sped up songs", "nhạc speed up"),
      c("TikTok audios", "Âm thanh TikTok", "tiktok audios", "âm thanh tiktok"),
    ]),
    g("Thư giãn", [
      c("Sleep music", "Nhạc ngủ", "sleep music", "nhạc ngủ"),
      c("Asmr", "ASMR (âm thanh thư giãn)", "asmr", "asmr"),
    ]),
  ]),
  g("Trò chơi", [
    c("Video games", "Game", "video games", "game", true),
    g("Bắn súng", [
      c("Call of Duty", "Game Call of Duty", "call of duty", "game call of duty"),
      c("Fortnite", "Game Fortnite", "fortnite", "game fortnite"),
      c("Valorant", "Game Valorant", "valorant", "game valorant"),
      c("Apex Legends", "Game Apex Legends", "apex legends", "game apex legends"),
      c("Rainbow Six Siege", "Game Rainbow Six Siege", "rainbow six siege", "game rainbow six siege"),
      c("Destiny", "Game Destiny", "destiny 2", "destiny 2"),
    ]),
    g("Thế giới mở và sáng tạo", [
      c("Minecraft", "Game Minecraft", "minecraft", "game minecraft"),
      c("Minecraft roleplay", "Nhập vai Minecraft", "minecraft roleplay", "nhập vai minecraft"),
      c("Roblox", "Game Roblox", "roblox", "game roblox"),
      c("GTA", "Game GTA", "gta", "game gta"),
      c("Ark Survival", "Game Ark Survival", "ark survival", "game ark survival"),
      c("BeamNG.drive", "Game BeamNG.drive", "beamng.drive", "game beamng.drive"),
    ]),
    g("Kinh dị và suy luận", [
      c("Five Nights at Freddy's", "Game Five Nights at Freddy's", "five nights at freddy's", "game five nights at freddy's"),
      c("Poppy Playtime", "Game Poppy Playtime", "poppy playtime", "game poppy playtime"),
      c("Among Us", "Game Among Us", "among us", "game among us"),
    ]),
    g("Chiến thuật và mobile", [
      c("League of Legends", "Game Liên Minh Huyền Thoại", "league of legends", "game liên minh huyền thoại"),
      c("Mobile games", "Game mobile", "mobile games", "game mobile"),
      c("Gacha", "Game gacha", "gacha games", "game gacha"),
      c("Pokemon", "Pokémon", "pokemon", "pokémon"),
      c("Tiles Hop", "Game Tiles Hop", "tiles hop", "game tiles hop"),
    ]),
    g("Cờ, bài và nhập vai", [
      c("Chess", "Cờ vua", "chess", "cờ vua"),
      c("Card games", "Game thẻ bài", "card games", "game thẻ bài"),
      c("Poker", "Poker", "poker", "poker"),
      c("Gambling", "Cờ bạc", "gambling", "cờ bạc"),
      c("Role playing", "Nhập vai", "role playing", "nhập vai"),
    ]),
    c("Game development", "Phát triển game", "game development", "phát triển game"),
  ]),
  g("Thể thao", [
    c("Sports", "Thể thao", "sports", "thể thao", true),
    c("Olympic sport", "Thể thao Olympic", "olympic sport", "thể thao olympic"),
    g("Môn bóng", [
      c("Soccer", "Bóng đá", "soccer", "bóng đá"),
      c("American football", "Bóng bầu dục Mỹ", "american football", "bóng bầu dục mỹ"),
      c("Rugby", "Bóng bầu dục (rugby)", "rugby", "rugby"),
      c("Baseball", "Bóng chày", "baseball", "bóng chày"),
      c("Volleyball", "Bóng chuyền", "volleyball", "bóng chuyền"),
      c("Cricket", "Bóng gậy (cricket)", "cricket", "bóng gậy"),
      c("Golf", "Golf", "golf", "golf"),
      c("Hockey", "Khúc côn cầu", "hockey", "khúc côn cầu"),
      c("Lacrosse", "Bóng vợt (lacrosse)", "lacrosse", "bóng vợt"),
      c("Korfball", "Korfball (thể thao)", "korfball", "korfball"),
      c("Croquet", "Croquet (môn thể thao dùng búa đánh bóng)", "croquet", "croquet"),
      c("Bowling", "Bowling (bóng gỗ)", "bowling", "bowling"),
      c("Cue sports", "Bi-a / snooker", "billiards snooker", "bi-a"),
      g("Bóng rổ", [
        c("Basketball", "Bóng rổ", "basketball", "bóng rổ", true),
        c("WNBA basketball", "Bóng rổ nữ (WNBA)", "wnba basketball", "bóng rổ nữ"),
      ]),
    ]),
    g("Môn dùng vợt", [
      c("Tennis", "Quần vợt", "tennis", "quần vợt"),
      c("Table tennis", "Bóng bàn", "table tennis", "bóng bàn"),
      c("Badminton", "Cầu lông", "badminton", "cầu lông"),
      c("Squash", "Bóng quần", "squash sport", "bóng quần"),
      c("Paddleball", "Paddleball (thể thao)", "paddleball", "paddleball"),
    ]),
    g("Võ và đối kháng", [
      c("Martial arts", "Võ thuật", "martial arts", "võ thuật", true),
      c("Boxing", "Quyền anh", "boxing", "quyền anh"),
      c("UFC & MMA", "Võ tổng hợp (MMA)", "ufc and mma", "mma"),
      c("General wrestling", "Đấu vật (giải trí)", "pro wrestling", "đấu vật"),
      c("WWE", "Đấu vật WWE", "wwe", "wwe"),
      c("Fencing", "Đấu kiếm", "fencing", "đấu kiếm"),
    ]),
    g("Đua xe", [
      c("Motorsports", "Thể thao đua xe", "motorsports", "thể thao đua xe", true),
      c("Formula One", "Đua xe F1", "formula one", "đua xe f1"),
      c("MotoGP", "Đua xe MotoGP", "motogp", "đua xe motogp"),
      c("NASCAR", "Đua xe NASCAR", "nascar", "đua xe nascar"),
      c("IndyCar", "Đua xe IndyCar", "indycar", "đua xe indycar"),
    ]),
    g("Dưới nước", [
      c("Swimming", "Bơi lội", "swimming", "bơi lội"),
      c("Surfing", "Lướt sóng", "surfing", "lướt sóng"),
      c("Scuba diving", "Lặn biển", "scuba diving", "lặn biển"),
      c("Rowing", "Chèo thuyền", "rowing", "chèo thuyền"),
      c("Kayaking", "Chèo kayak", "kayaking", "chèo kayak"),
      c("Boating", "Chèo thuyền / đi thuyền", "boating", "chèo thuyền"),
    ]),
    g("Mùa đông", [
      c("Winter sports", "Thể thao mùa đông", "winter sports", "thể thao mùa đông", true),
      c("Skiing", "Trượt tuyết", "skiing", "trượt tuyết"),
      c("Ice skating", "Trượt băng nghệ thuật", "ice skating", "trượt băng nghệ thuật"),
      c("Ice hockey", "Khúc côn cầu trên băng", "ice hockey", "khúc côn cầu trên băng"),
    ]),
    g("Điền kinh và thể dục", [
      c("Track and field", "Điền kinh", "track and field", "điền kinh", true),
      c("Running", "Chạy bộ", "running", "chạy bộ"),
      c("Cycling", "Đạp xe", "cycling", "đạp xe"),
      c("Gymnastics", "Thể dục dụng cụ", "gymnastics", "thể dục dụng cụ"),
      c("Cheerleading", "Cổ vũ thể thao", "cheerleading", "cổ vũ thể thao"),
    ]),
    g("Mạo hiểm và leo trèo", [
      c("Extreme sports", "Thể thao mạo hiểm", "extreme sports", "thể thao mạo hiểm", true),
      c("Climbing", "Leo núi", "climbing", "leo núi"),
      c("Hiking", "Leo núi / trekking", "hiking", "leo núi"),
      c("Caving", "Thám hiểm hang động", "caving", "thám hiểm hang động"),
      c("Skateboarding", "Trượt ván", "skateboarding", "trượt ván"),
    ]),
    g("Nhắm đích", [
      c("Archery", "Bắn cung", "archery", "bắn cung"),
      c("Darts", "Phi tiêu", "darts", "phi tiêu"),
      c("Airsoft", "Bắn súng mô hình (airsoft)", "airsoft", "bắn súng mô hình"),
    ]),
    g("Với động vật", [
      c("Animal sports", "Thể thao liên quan đến động vật", "animal sports", "thể thao liên quan đến động vật", true),
      c("Horse racing", "Đua ngựa", "horse racing", "đua ngựa"),
      c("Rodeo", "Đua bò / rodeo", "rodeo", "đua bò"),
    ]),
  ]),
  g("Đời sống", [
    c("Lifestyle", "Phong cách sống", "lifestyle", "phong cách sống", true),
    g("Nhà và gia đình", [
      c("Family", "Gia đình", "family", "gia đình"),
      c("Do it yourself", "Tự làm (DIY)", "diy", "tự làm đồ diy"),
      c("Gardening", "Làm vườn", "gardening", "làm vườn"),
      c("Prepping", "Chuẩn bị sinh tồn", "prepping", "chuẩn bị sinh tồn"),
    ]),
    g("Nơi sống và lối sống", [
      c("Rural living", "Cuộc sống nông thôn", "rural living", "cuộc sống nông thôn"),
      c("Urban living", "Cuộc sống đô thị", "urban living", "cuộc sống đô thị"),
      c("Nudism", "Khỏa thân (lifestyle)", "nudism", "nudism lifestyle"),
    ]),
    g("Ẩm thực", [
      c("Cooking", "Nấu ăn", "cooking", "nấu ăn", true),
      c("Fast food", "Đồ ăn nhanh", "fast food", "đồ ăn nhanh"),
      c("Mukbang", "Mukbang (ăn uống trước camera)", "mukbang", "mukbang"),
    ]),
    g("Làm đẹp", [
      c("Beauty for teenagers", "Làm đẹp cho tuổi teen", "beauty for teenagers", "làm đẹp cho tuổi teen"),
      c("Beauty for middle age women", "Làm đẹp cho phụ nữ trung niên", "beauty for middle age women", "làm đẹp cho phụ nữ trung niên"),
      c("Beauty for elderly women", "Làm đẹp cho phụ nữ lớn tuổi", "beauty for elderly women", "làm đẹp cho phụ nữ lớn tuổi"),
    ]),
    g("Thời trang", [
      c("Fashion for women", "Thời trang nữ", "fashion for women", "thời trang nữ"),
      c("Fashion for men", "Thời trang nam", "fashion for men", "thời trang nam"),
    ]),
  ]),
  g("Du lịch và thiên nhiên", [
    g("Du lịch", [
      c("Travel", "Du lịch", "travel", "du lịch", true),
      c("Travel documentary", "Phim tài liệu du lịch", "travel documentary", "phim tài liệu du lịch"),
      c("Theme parks", "Công viên giải trí", "theme parks", "công viên giải trí"),
    ]),
    g("Động vật", [
      c("Wildlife", "Động vật hoang dã", "wildlife", "động vật hoang dã"),
      c("Pets", "Thú cưng", "pets", "thú cưng"),
      c("Pets rescue", "Giải cứu động vật", "pets rescue", "giải cứu động vật"),
    ]),
    g("Câu cá và săn bắn", [
      c("Fishing", "Câu cá", "fishing", "câu cá"),
      c("Hunting", "Săn bắn", "hunting", "săn bắn"),
    ]),
  ]),
  g("Xe cộ và phương tiện", [
    c("Autos", "Xe cộ / ô tô", "cars", "xe cộ"),
    c("Motorcycles", "Xe máy", "motorcycles", "xe máy"),
    c("Trains", "Tàu hỏa", "trains", "tàu hỏa"),
    c("Aviation", "Hàng không", "aviation", "hàng không"),
  ]),
  g("Trẻ em", [
    c("Kids content", "Nội dung trẻ em", "kids content", "nội dung trẻ em", true),
    g("Hoạt hình và bài hát", [
      c("Kids animation", "Hoạt hình cho trẻ em", "kids animation", "hoạt hình cho trẻ em"),
      c("Animated videos for children", "Video hoạt hình cho trẻ em", "animated videos for children", "video hoạt hình cho trẻ em"),
      c("Nursery rhymes", "Đồng dao trẻ em", "nursery rhymes", "đồng dao trẻ em"),
      c("Paw Patrol", "Hoạt hình Paw Patrol", "paw patrol", "hoạt hình paw patrol"),
    ]),
    g("Đồ chơi và thử thách", [
      c("Toys", "Đồ chơi", "toys", "đồ chơi", true),
      c("Lego", "Lego", "lego", "lego"),
      c("Playmobil", "Đồ chơi Playmobil", "playmobil", "đồ chơi playmobil"),
      c("General challenge videos for children", "Video thử thách cho trẻ em", "challenge for kids", "video thử thách cho trẻ em"),
    ]),
  ]),
  g("Nghệ thuật và sưu tầm", [
    c("Arts", "Nghệ thuật", "art documentary", "nghệ thuật", true),
    g("Mỹ thuật và thiết kế", [
      c("Painting", "Hội họa", "painting", "hội họa"),
      c("Drawing", "Vẽ", "drawing", "vẽ"),
      c("Digital art", "Nghệ thuật số", "digital art", "nghệ thuật số"),
      c("Design", "Thiết kế", "design", "thiết kế"),
      c("Graphic design", "Thiết kế đồ họa", "graphic design", "thiết kế đồ họa"),
      c("Crafts", "Thủ công", "crafts", "thủ công"),
      c("Vintage photography", "Nhiếp ảnh cổ điển", "vintage photography", "nhiếp ảnh cổ điển"),
    ]),
    g("Sưu tầm và hoài niệm", [
      c("Collecting", "Sưu tầm", "collecting", "sưu tầm", true),
      c("Antiques", "Đồ cổ", "antiques", "đồ cổ"),
      c("Figurines", "Mô hình (figure)", "figure collection", "mô hình figure"),
      c("Trading cards", "Thẻ sưu tầm", "trading cards", "thẻ sưu tầm"),
      c("Nostalgia", "Hoài niệm", "nostalgia", "hoài niệm"),
    ]),
  ]),
]

/** Từ khóa đã dịch sẵn cho các ngôn ngữ khác; thể loại chưa có ở đây thì dùng tiếng Anh. */
const L = ['vi', 'en', 'de', 'fr', 'es', 'pt', 'ja', 'ko'] as const
const DONE: Record<string, readonly string[]> = {
  "History": ['lịch sử', 'history documentary', 'geschichte doku', 'documentaire histoire', 'documental historia', 'documentário história', '歴史 解説', '역사 다큐'],
  "Unsolved mysteries": ['vụ án bí ẩn', 'unsolved mysteries', 'ungelöste rätsel', 'mystères non résolus', 'misterios sin resolver', 'mistérios não resolvidos', '未解決事件', '미스터리 사건'],
  "Space & exploration": ['khám phá vũ trụ', 'space explained', 'weltraum doku', 'espace documentaire', 'universo documental', 'universo documentário', '宇宙 解説', '우주 다큐'],
  "Psychology": ['tâm lý học', 'psychology explained', 'psychologie erklärt', 'psychologie expliquée', 'psicología explicada', 'psicologia explicada', '心理学 解説', '심리학'],
  "Business": ['câu chuyện kinh doanh', 'business case study', 'wirtschaft doku', 'histoire entreprise', 'historia de empresas', 'história de empresas', '企業 解説', '기업 이야기'],
  "Personal finance": ['tài chính cá nhân', 'personal finance', 'finanzen lernen', 'finances personnelles', 'finanzas personales', 'finanças pessoais', 'お金 勉強', '재테크'],
  "Artificial intelligence": ['công cụ AI', 'AI tools tutorial', 'KI tools anleitung', 'outils IA tutoriel', 'herramientas IA tutorial', 'ferramentas IA tutorial', 'AI ツール 使い方', 'AI 도구 사용법'],
  "Geography": ['khám phá đất nước', 'geography explained', 'geografie erklärt', 'géographie expliquée', 'geografía explicada', 'geografia explicada', '地理 解説', '지리 이야기'],
  "Engineering": ['siêu công trình', 'engineering documentary', 'technik doku', 'ingénierie documentaire', 'ingeniería documental', 'engenharia documentário', '建築 技術 解説', '건축 공학 다큐'],
  "Stoicism": ['triết học khắc kỷ', 'stoicism philosophy', 'stoizismus philosophie', 'stoïcisme philosophie', 'estoicismo filosofía', 'estoicismo filosofia', '哲学 解説', '철학 이야기'],
  "Wildlife": ['thế giới động vật', 'wildlife documentary', 'tierdoku', 'documentaire animalier', 'documental animales', 'documentário animais', '動物 ドキュメンタリー', '동물 다큐'],
  "Sleep music": ['nhạc thư giãn ngủ', 'relaxing sleep sounds', 'entspannungsmusik schlafen', 'musique relaxante sommeil', 'música relajante dormir', 'música relaxante dormir', '睡眠用 bgm', '수면 음악'],
}
const OLD: Record<string, string> = {"Lịch sử": "History", "Bí ẩn, vụ án": "Unsolved mysteries", "Khoa học, vũ trụ": "Space & exploration", "Tâm lý học": "Psychology", "Kinh doanh": "Business", "Tài chính cá nhân": "Personal finance", "Công nghệ, AI": "Artificial intelligence", "Địa lý, đất nước": "Geography", "Kỹ thuật, công trình": "Engineering", "Triết học, bài học sống": "Stoicism", "Thiên nhiên, động vật": "Wildlife", "Âm thanh thư giãn": "Sleep music"}

interface Found { cat: Category; path: string[] }
const walk = (nodes: Node[], path: string[]): Found[] => nodes.flatMap(n => isGroup(n) ? walk(n.items, [...path, n.group]) : [{ cat: n, path }])
export const CATS: Found[] = walk(TREE, [])
const BY = new Map(CATS.map(x => [x.cat.id, x]))
export const category = (id: string) => BY.get(id)
/** Nhận cả tên chủ đề của các bản cũ. */
export const categoryId = (v: string): string | null => BY.has(v) ? v : OLD[v] ?? null
export const DEFAULT_CATS = ['History', 'Unsolved mysteries', 'Space & exploration']
export const langOf = (country: string) => COUNTRIES.find(k => k.code === country)?.lang ?? 'en'
/** Bản dịch người dùng đã nhờ Claude làm: thể loại, rồi ngôn ngữ. */
export type Translated = Record<string, Record<string, string>>
/** Ngôn ngữ này chưa có từ khóa bản xứ nên catTerm đang trả về tiếng Anh. */
export const isGap = (id: string, country: string, extra: Translated = {}) => { const l = langOf(country); return l !== 'en' && l !== 'vi' && !extra[id]?.[l] && !(DONE[id] && L.includes(l as typeof L[number])) }
export function catTerm(id: string, country: string, extra: Translated = {}): string {
  const x = BY.get(id)!.cat, lang = langOf(country), t = DONE[id]
  return extra[id]?.[lang] ? extra[id][lang] : t ? t[L.indexOf(lang as typeof L[number])] ?? t[1]! : lang === 'vi' ? x.vi : x.en
}
/** Tìm không cần dấu, theo tên Việt, tên Anh hoặc tên nhóm. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()
export function findCats(text: string): Found[] {
  const words = fold(text).split(/\s+/).filter(Boolean); if (!words.length) return []
  const own = (x: Found) => words.every(w => fold(x.cat.name + ' ' + x.cat.id).includes(w))
  const hits = CATS.filter(x => { const s = fold([x.cat.name, x.cat.id, ...x.path, ...x.path.map(p => tr(p))].join(' ')); return words.every(w => s.includes(w)) })
  return [...hits.filter(own), ...hits.filter(x => !own(x))]
}
