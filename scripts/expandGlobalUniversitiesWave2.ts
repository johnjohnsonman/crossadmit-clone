import fs from "fs";
import path from "path";
import type { UniversityProfile, WorldRegion, UniversityMajor } from "../lib/types";

type SeedUni = [
  slug: string,
  ko: string,
  en: string,
  shortName: string,
  country: string,
  countryCode: string,
  region: WorldRegion,
  city: string,
  lat: number,
  lng: number,
  color: string,
  website: string,
  hasMedical: boolean,
  yieldRate: number
];

const WAVE2_EXPANSION: SeedUni[] = [
  // ==================== 🇺🇸 UNITED STATES (+85) ====================
  ["carleton", "칼턴 칼리지", "Carleton College", "Carleton", "United States", "US", "US", "Northfield, MN", 44.4619, -93.1538, "#0B5091", "https://www.carleton.edu", false, 44.0],
  ["grinnell", "그리넬 칼리지", "Grinnell College", "Grinnell", "United States", "US", "US", "Grinnell, IA", 41.7478, -92.7219, "#DA291C", "https://www.grinnell.edu", false, 38.0],
  ["haverford", "하버포드 칼리지", "Haverford College", "Haverford", "United States", "US", "US", "Haverford, PA", 40.0093, -75.3055, "#8C1D40", "https://www.haverford.edu", false, 39.0],
  ["vassar", "배서 칼리지", "Vassar College", "Vassar", "United States", "US", "US", "Poughkeepsie, NY", 41.6869, -73.8958, "#861F41", "https://www.vassar.edu", false, 40.0],
  ["colgate", "콜게이트 대학교", "Colgate University", "Colgate", "United States", "US", "US", "Hamilton, NY", 42.8195, -75.5363, "#821019", "https://www.colgate.edu", false, 42.0],
  ["hamilton", "해밀턴 칼리지", "Hamilton College", "Hamilton", "United States", "US", "US", "Clinton, NY", 43.0510, -75.4063, "#002F86", "https://www.hamilton.edu", false, 40.0],
  ["davidson", "데이비슨 칼리지", "Davidson College", "Davidson", "United States", "US", "US", "Davidson, NC", 35.5015, -80.8442, "#AC1A2F", "https://www.davidson.edu", false, 41.0],
  ["barnard", "바너드 칼리지", "Barnard College", "Barnard", "United States", "US", "US", "New York, NY", 40.8095, -73.9636, "#01519A", "https://barnard.edu", false, 53.0],
  ["smith", "스미스 칼리지", "Smith College", "Smith", "United States", "US", "US", "Northampton, MA", 42.3183, -72.6381, "#002855", "https://www.smith.edu", false, 37.0],
  ["bates", "베이츠 칼리지", "Bates College", "Bates", "United States", "US", "US", "Lewiston, ME", 44.1057, -70.2022, "#881124", "https://www.bates.edu", false, 41.0],
  ["colby", "콜비 칼리지", "Colby College", "Colby", "United States", "US", "US", "Waterville, ME", 44.5639, -69.6626, "#002878", "https://www.colby.edu", false, 42.0],
  ["macalester", "매캘리스터 칼리지", "Macalester College", "Macalester", "United States", "US", "US", "St. Paul, MN", 44.9379, -93.1691, "#01426A", "https://www.macalester.edu", false, 34.0],
  ["reed", "리드 칼리지", "Reed College", "Reed", "United States", "US", "US", "Portland, OR", 45.4810, -122.6306, "#A70E16", "https://www.reed.edu", false, 31.0],
  ["oberlin", "오벌린 칼리지", "Oberlin College", "Oberlin", "United States", "US", "US", "Oberlin, OH", 41.2939, -82.2174, "#A6192E", "https://www.oberlin.edu", false, 30.0],
  ["kenyon", "케니언 칼리지", "Kenyon College", "Kenyon", "United States", "US", "US", "Gambier, OH", 40.3756, -82.3971, "#4B2E83", "https://www.kenyon.edu", false, 33.0],
  ["washington-lee", "워싱턴 앤 리 대학교", "Washington and Lee University", "W&L", "United States", "US", "US", "Lexington, VA", 37.7897, -79.4426, "#002F6C", "https://www.wlu.edu", false, 43.0],
  ["wesleyan", "웨슬리언 대학교", "Wesleyan University", "Wesleyan", "United States", "US", "US", "Middletown, CT", 41.5567, -72.6569, "#B22222", "https://www.wesleyan.edu", false, 39.0],
  ["bryn-mawr", "브린모어 칼리지", "Bryn Mawr College", "Bryn Mawr", "United States", "US", "US", "Bryn Mawr, PA", 40.0265, -75.3137, "#F2A900", "https://www.brynmawr.edu", false, 34.0],
  ["scripps", "스크립스 칼리지", "Scripps College", "Scripps", "United States", "US", "US", "Claremont, CA", 34.1040, -117.7105, "#2C5234", "https://www.scrippscollege.edu", false, 35.0],
  ["pitzer", "피처 칼리지", "Pitzer College", "Pitzer", "United States", "US", "US", "Claremont, CA", 34.1035, -117.7052, "#F7941D", "https://www.pitzer.edu", false, 40.0],
  ["colorado-college", "콜로라도 칼리지", "Colorado College", "Colorado Col", "United States", "US", "US", "Colorado Springs, CO", 38.8475, -104.8247, "#FDB913", "https://www.coloradocollege.edu", false, 44.0],
  ["brandeis", "브랜다이스 대학교", "Brandeis University", "Brandeis", "United States", "US", "US", "Waltham, MA", 42.3657, -71.2586, "#003478", "https://www.brandeis.edu", false, 28.0],
  ["villanova", "빌라노바 대학교", "Villanova University", "Villanova", "United States", "US", "US", "Villanova, PA", 40.0369, -75.3426, "#00205B", "https://www1.villanova.edu", false, 36.0],
  ["santa-clara", "산타클라라 대학교", "Santa Clara University", "SCU", "United States", "US", "US", "Santa Clara, CA", 37.3496, -121.9390, "#862633", "https://www.scu.edu", false, 24.0],
  ["pepperdine", "페퍼다인 대학교", "Pepperdine University", "Pepperdine", "United States", "US", "US", "Malibu, CA", 34.0414, -118.7096, "#00205B", "https://www.pepperdine.edu", false, 23.0],
  ["lmu-la", "로욜라 메리마운트 대학교", "Loyola Marymount University", "LMU", "United States", "US", "US", "Los Angeles, CA", 33.9701, -118.4179, "#880029", "https://www.lmu.edu", false, 22.0],
  ["usd", "샌디에이고 대학교", "University of San Diego", "USD", "United States", "US", "US", "San Diego, CA", 32.7720, -117.1882, "#003B70", "https://www.sandiego.edu", false, 22.0],
  ["cal-poly-slo", "칼폴리 샌루이스오비스포", "Cal Poly San Luis Obispo", "Cal Poly", "United States", "US", "US", "San Luis Obispo, CA", 35.3050, -120.6625, "#154734", "https://www.calpoly.edu", false, 32.0],
  ["sdsu", "샌디에이고 주립대학교", "San Diego State University", "SDSU", "United States", "US", "US", "San Diego, CA", 32.7757, -117.0719, "#A6192E", "https://www.sdsu.edu", false, 24.0],
  ["sjsu", "산호세 주립대학교", "San Jose State University", "SJSU", "United States", "US", "US", "San Jose, CA", 37.3352, -121.8811, "#0055A2", "https://www.sjsu.edu", false, 22.0],
  ["ucr", "UC 리버사이드", "UC Riverside", "UCR", "United States", "US", "US", "Riverside, CA", 33.9737, -117.3281, "#003DA5", "https://www.ucr.edu", true, 16.0],
  ["uc-merced", "UC 머세드", "UC Merced", "UC Merced", "United States", "US", "US", "Merced, CA", 37.3647, -120.4241, "#002856", "https://www.ucmerced.edu", false, 14.0],
  ["uga", "조지아 대학교", "University of Georgia", "UGA", "United States", "US", "US", "Athens, GA", 33.9480, -83.3773, "#BA0C2F", "https://www.uga.edu", false, 39.0],
  ["fsu", "플로리다 주립대학교", "Florida State University", "FSU", "United States", "US", "US", "Tallahassee, FL", 30.4419, -84.2985, "#782F40", "https://www.fsu.edu", true, 34.0],
  ["usf", "사우스플로리다 대학교", "University of South Florida", "USF", "United States", "US", "US", "Tampa, FL", 28.0587, -82.4139, "#006747", "https://www.usf.edu", true, 26.0],
  ["ucf", "센트럴플로리다 대학교", "University of Central Florida", "UCF", "United States", "US", "US", "Orlando, FL", 28.6024, -81.2001, "#BA9B37", "https://www.ucf.edu", true, 32.0],
  ["uconn", "코네티컷 대학교", "University of Connecticut", "UConn", "United States", "US", "US", "Storrs, CT", 41.8077, -72.2540, "#000E2F", "https://uconn.edu", true, 21.0],
  ["clemson", "클렘슨 대학교", "Clemson University", "Clemson", "United States", "US", "US", "Clemson, SC", 34.6783, -82.8390, "#F56600", "https://www.clemson.edu", false, 29.0],
  ["auburn", "오번 대학교", "Auburn University", "Auburn", "United States", "US", "US", "Auburn, AL", 32.5934, -85.4952, "#0C2340", "https://www.auburn.edu", false, 28.0],
  ["alabama", "앨라배마 대학교", "University of Alabama", "Alabama", "United States", "US", "US", "Tuscaloosa, AL", 33.2140, -87.5391, "#9E1B32", "https://www.ua.edu", false, 25.0],
  ["utk", "테네시 대학교 녹스빌", "University of Tennessee, Knoxville", "UTK", "United States", "US", "US", "Knoxville, TN", 35.9544, -83.9295, "#FF8200", "https://www.utk.edu", false, 31.0],
  ["uiowa", "아이오와 대학교", "University of Iowa", "Iowa", "United States", "US", "US", "Iowa City, IA", 41.6627, -91.5549, "#FFCD00", "https://uiowa.edu", true, 22.0],
  ["iastate", "아이오와 주립대학교", "Iowa State University", "Iowa State", "United States", "US", "US", "Ames, IA", 42.0266, -93.6465, "#C8102E", "https://www.iastate.edu", false, 24.0],
  ["unl", "네브래스카 대학교 링컨", "University of Nebraska-Lincoln", "UNL", "United States", "US", "US", "Lincoln, NE", 40.8202, -96.7005, "#D00000", "https://www.unl.edu", false, 26.0],
  ["ku", "캔자스 대학교", "University of Kansas", "KU", "United States", "US", "US", "Lawrence, KS", 38.9543, -95.2558, "#0051BA", "https://ku.edu", true, 25.0],
  ["mizzou", "미주리 대학교", "University of Missouri", "Mizzou", "United States", "US", "US", "Columbia, MO", 38.9404, -92.3277, "#F1B82D", "https://missouri.edu", true, 27.0],
  ["uoregon", "오리건 대학교", "University of Oregon", "Oregon", "United States", "US", "US", "Eugene, OR", 44.0448, -123.0726, "#154733", "https://www.uoregon.edu", false, 18.0],
  ["oregon-state", "오리건 주립대학교", "Oregon State University", "OSU", "United States", "US", "US", "Corvallis, OR", 44.5638, -123.2794, "#D73F09", "https://oregonstate.edu", false, 22.0],
  ["wsu", "워싱턴 주립대학교", "Washington State University", "WSU", "United States", "US", "US", "Pullman, WA", 46.7319, -117.1542, "#981E32", "https://wsu.edu", true, 23.0],
  ["utah", "유타 대학교", "University of Utah", "Utah", "United States", "US", "US", "Salt Lake City, UT", 40.7649, -111.8421, "#CC0000", "https://www.utah.edu", true, 28.0],
  ["byu", "브리검 영 대학교", "Brigham Young University", "BYU", "United States", "US", "US", "Provo, UT", 40.2518, -111.6493, "#002E5D", "https://www.byu.edu", false, 78.0],
  ["arizona", "애리조나 대학교", "University of Arizona", "Arizona", "United States", "US", "US", "Tucson, AZ", 32.2319, -110.9501, "#AB0520", "https://www.arizona.edu", true, 23.0],
  ["colorado-mines", "콜로라도 광산대학교", "Colorado School of Mines", "Mines", "United States", "US", "US", "Golden, CO", 39.7510, -105.2226, "#21314D", "https://www.mines.edu", false, 26.0],
  ["baylor", "베일러 대학교", "Baylor University", "Baylor", "United States", "US", "US", "Waco, TX", 31.5497, -97.1143, "#154734", "https://www.baylor.edu", false, 24.0],
  ["tcu", "텍사스 크리스천 대학교", "Texas Christian University", "TCU", "United States", "US", "US", "Fort Worth, TX", 32.7097, -97.3681, "#4D1979", "https://www.tcu.edu", true, 24.0],
  ["uh", "휴스턴 대학교", "University of Houston", "UH", "United States", "US", "US", "Houston, TX", 29.7199, -95.3422, "#C8102E", "https://www.uh.edu", true, 29.0],
  ["binghamton", "빙엄턴 대학교 (SUNY)", "Binghamton University", "Binghamton", "United States", "US", "US", "Binghamton, NY", 42.0894, -75.9695, "#005A43", "https://www.binghamton.edu", false, 23.0],
  ["ubuffalo", "버펄로 대학교 (SUNY)", "University at Buffalo", "UB", "United States", "US", "US", "Buffalo, NY", 43.0008, -78.7890, "#005BBB", "https://www.buffalo.edu", true, 19.0],
  ["baruch", "바루크 칼리지 (CUNY)", "Baruch College", "Baruch", "United States", "US", "US", "New York, NY", 40.7402, -73.9834, "#003C71", "https://www.baruch.cuny.edu", false, 29.0],
  ["cooper-union", "쿠퍼 유니언", "Cooper Union", "Cooper Union", "United States", "US", "US", "New York, NY", 40.7294, -73.9903, "#1E1E1E", "https://cooper.edu", false, 47.0],
  ["stevens", "스티븐스 공과대학교", "Stevens Institute of Technology", "Stevens", "United States", "US", "US", "Hoboken, NJ", 40.7448, -74.0256, "#A32638", "https://www.stevens.edu", false, 21.0],
  ["njit", "뉴저지 공과대학교", "New Jersey Institute of Technology", "NJIT", "United States", "US", "US", "Newark, NJ", 40.7424, -74.1784, "#CC0000", "https://www.njit.edu", false, 20.0],
  ["wpi", "우스터 폴리테크닉 대학교", "Worcester Polytechnic Institute", "WPI", "United States", "US", "US", "Worcester, MA", 42.2746, -71.8063, "#AC2B37", "https://www.wpi.edu", false, 22.0],
  ["rit", "로체스터 공과대학교", "Rochester Institute of Technology", "RIT", "United States", "US", "US", "Rochester, NY", 43.0845, -77.6749, "#F76902", "https://www.rit.edu", false, 23.0],
  ["drexel", "드렉셀 대학교", "Drexel University", "Drexel", "United States", "US", "US", "Philadelphia, PA", 39.9566, -75.1899, "#07294D", "https://drexel.edu", true, 16.0],
  ["temple", "템플 대학교", "Temple University", "Temple", "United States", "US", "US", "Philadelphia, PA", 39.9812, -75.1554, "#9D2235", "https://www.temple.edu", true, 19.0],
  ["american-u", "아메리칸 대학교", "American University", "American", "United States", "US", "US", "Washington, DC", 38.9376, -77.0870, "#004F9F", "https://www.american.edu", false, 20.0],
  ["howard", "하워드 대학교", "Howard University", "Howard", "United States", "US", "US", "Washington, DC", 38.9227, -77.0194, "#003A63", "https://howard.edu", true, 29.0],
  ["gmu", "조지 메이슨 대학교", "George Mason University", "GMU", "United States", "US", "US", "Fairfax, VA", 38.8315, -77.3121, "#006633", "https://www.gmu.edu", false, 23.0],
  ["udel", "델라웨어 대학교", "University of Delaware", "UDel", "United States", "US", "US", "Newark, DE", 39.6780, -75.7506, "#00539F", "https://www.udel.edu", false, 19.0],
  ["uvm", "버몬트 대학교", "University of Vermont", "UVM", "United States", "US", "US", "Burlington, VT", 44.4779, -73.1965, "#154734", "https://www.uvm.edu", true, 17.0],
  ["uic", "일리노이 대학교 시카고", "University of Illinois Chicago", "UIC", "United States", "US", "US", "Chicago, IL", 41.8708, -87.6505, "#D50032", "https://www.uic.edu", true, 24.0],
  ["iit-chicago", "일리노이 공과대학교", "Illinois Institute of Technology", "Illinois Tech", "United States", "US", "US", "Chicago, IL", 41.8349, -87.6270, "#CC0000", "https://www.iit.edu", false, 18.0],
  ["rose-hulman", "로즈-헐먼 공과대학교", "Rose-Hulman Institute of Technology", "Rose-Hulman", "United States", "US", "US", "Terre Haute, IN", 39.4833, -87.3241, "#800000", "https://www.rose-hulman.edu", false, 25.0],
  ["olin", "올린 공과대학", "Olin College of Engineering", "Olin", "United States", "US", "US", "Needham, MA", 42.2932, -71.2636, "#0066CC", "https://www.olin.edu", false, 56.0],
  ["berklee", "버클리 음악대학", "Berklee College of Music", "Berklee", "United States", "US", "US", "Boston, MA", 42.3465, -71.0870, "#D61F26", "https://www.berklee.edu", false, 48.0],
  ["pratt", "프랫 인스티튜트", "Pratt Institute", "Pratt", "United States", "US", "US", "Brooklyn, NY", 40.6913, -73.9631, "#FFC72C", "https://www.pratt.edu", false, 29.0],
  ["calarts", "캘리포니아 인스티튜트 오브 디 아츠", "California Institute of the Arts", "CalArts", "United States", "US", "US", "Valencia, CA", 34.3935, -118.5671, "#E4002B", "https://calarts.edu", false, 52.0],
  ["scad", "사바나 예술 디자인 대학교", "Savannah College of Art and Design", "SCAD", "United States", "US", "US", "Savannah, GA", 32.0761, -81.0933, "#1A1A1A", "https://www.scad.edu", false, 34.0],
  ["hawaii-manoa", "하와이 대학교 마노아", "University of Hawaii at Manoa", "UH Manoa", "United States", "US", "US", "Honolulu, HI", 21.2969, -157.8171, "#024731", "https://manoa.hawaii.edu", true, 25.0],
  ["uc-sf", "UC 샌프란시스코 (UCSF)", "University of California, San Francisco", "UCSF", "United States", "US", "US", "San Francisco, CA", 37.7631, -122.4586, "#052049", "https://www.ucsf.edu", true, 75.0],
  ["rockefeller", "록펠러 대학교", "Rockefeller University", "Rockefeller", "United States", "US", "US", "New York, NY", 40.7629, -73.9557, "#003B71", "https://www.rockefeller.edu", true, 72.0],
  ["usc-carolina", "사우스캐롤라이나 대학교", "University of South Carolina", "UofSC", "United States", "US", "US", "Columbia, SC", 33.9938, -81.0299, "#73000A", "https://sc.edu", true, 24.0],
  ["uk-kentucky", "켄터키 대학교", "University of Kentucky", "Kentucky", "United States", "US", "US", "Lexington, KY", 38.0307, -84.5040, "#0033A0", "https://www.uky.edu", true, 26.0],
  ["oklahoma", "오클라호마 대학교", "University of Oklahoma", "OU", "United States", "US", "US", "Norman, OK", 35.2059, -97.4457, "#841617", "https://www.ou.edu", true, 32.0],

  // ==================== 🇬🇧 UNITED KINGDOM (+22) ====================
  ["newcastle-uk", "뉴캐슬 대학교", "Newcastle University", "Newcastle", "United Kingdom", "GB", "UK", "Newcastle upon Tyne", 54.9783, -1.6178, "#003865", "https://www.ncl.ac.uk", true, 54.0],
  ["liverpool", "리버풀 대학교", "University of Liverpool", "Liverpool", "United Kingdom", "GB", "UK", "Liverpool", 53.4066, -2.9665, "#212B58", "https://www.liverpool.ac.uk", true, 53.0],
  ["qub", "퀸즈 대학교 벨파스트", "Queen's University Belfast", "QUB", "United Kingdom", "GB", "UK", "Belfast", 54.5844, -5.9340, "#D6000D", "https://www.qub.ac.uk", true, 55.0],
  ["loughborough", "러프버러 대학교", "Loughborough University", "Loughborough", "United Kingdom", "GB", "UK", "Loughborough", 52.7650, -1.2321, "#4B286D", "https://www.lboro.ac.uk", false, 56.0],
  ["surrey", "서리 대학교", "University of Surrey", "Surrey", "United Kingdom", "GB", "UK", "Guildford", 51.2430, -0.5895, "#003087", "https://www.surrey.ac.uk", false, 51.0],
  ["sussex", "서식스 대학교", "University of Sussex", "Sussex", "United Kingdom", "GB", "UK", "Brighton", 50.8677, -0.0878, "#003B49", "https://www.sussex.ac.uk", true, 50.0],
  ["uea", "이스트앵글리아 대학교", "University of East Anglia", "UEA", "United Kingdom", "GB", "UK", "Norwich", 52.6221, 1.2400, "#E40046", "https://www.uea.ac.uk", true, 49.0],
  ["reading", "레딩 대학교", "University of Reading", "Reading", "United Kingdom", "GB", "UK", "Reading", 51.4414, -0.9418, "#D6192C", "https://www.reading.ac.uk", false, 48.0],
  ["leicester", "레스터 대학교", "University of Leicester", "Leicester", "United Kingdom", "GB", "UK", "Leicester", 52.6213, -1.1246, "#BA0C2F", "https://le.ac.uk", true, 47.0],
  ["rhul", "로열 홀러웨이 런던대", "Royal Holloway, University of London", "RHUL", "United Kingdom", "GB", "UK", "Egham", 51.4257, -0.5631, "#EE7623", "https://www.royalholloway.ac.uk", false, 49.0],
  ["soas", "SOAS 런던대학교", "SOAS University of London", "SOAS", "United Kingdom", "GB", "UK", "London", 51.5223, -0.1293, "#002B49", "https://www.soas.ac.uk", false, 52.0],
  ["city-london", "시티 세인트조지 런던대", "City St George's, University of London", "City London", "United Kingdom", "GB", "UK", "London", 51.5279, -0.1025, "#A71930", "https://www.city.ac.uk", true, 48.0],
  ["strathclyde", "스트래스클라이드 대학교", "University of Strathclyde", "Strathclyde", "United Kingdom", "GB", "UK", "Glasgow", 55.8615, -4.2425, "#002B5C", "https://www.strath.ac.uk", false, 52.0],
  ["aberdeen", "애버딘 대학교", "University of Aberdeen", "Aberdeen", "United Kingdom", "GB", "UK", "Aberdeen", 57.1647, -2.1000, "#002F6C", "https://www.abdn.ac.uk", true, 50.0],
  ["dundee", "던디 대학교", "University of Dundee", "Dundee", "United Kingdom", "GB", "UK", "Dundee", 56.4581, -2.9821, "#4365E2", "https://www.dundee.ac.uk", true, 49.0],
  ["heriot-watt", "헤리엇와트 대학교", "Heriot-Watt University", "Heriot-Watt", "United Kingdom", "GB", "UK", "Edinburgh", 55.9097, -3.3203, "#003D79", "https://www.hw.ac.uk", false, 48.0],
  ["brunel", "브루넬 대학교 런던", "Brunel University London", "Brunel", "United Kingdom", "GB", "UK", "London", 51.5326, -0.4728, "#003B71", "https://www.brunel.ac.uk", false, 46.0],
  ["swansea", "스완지 대학교", "Swansea University", "Swansea", "United Kingdom", "GB", "UK", "Swansea", 51.6104, -3.9803, "#242F60", "https://www.swansea.ac.uk", true, 47.0],
  ["kent", "켄트 대학교", "University of Kent", "Kent", "United Kingdom", "GB", "UK", "Canterbury", 51.2974, 1.0695, "#05345C", "https://www.kent.ac.uk", false, 46.0],
  ["essex", "에식스 대학교", "University of Essex", "Essex", "United Kingdom", "GB", "UK", "Colchester", 51.8777, 0.9467, "#E31C23", "https://www.essex.ac.uk", false, 46.0],
  ["ual", "런던 예술대학교 (UAL)", "University of the Arts London", "UAL", "United Kingdom", "GB", "UK", "London", 51.5177, -0.1165, "#111111", "https://www.arts.ac.uk", false, 64.0],
  ["lbs", "런던 비즈니스 스쿨 (LBS)", "London Business School", "LBS", "United Kingdom", "GB", "UK", "London", 51.5262, -0.1605, "#002B5C", "https://www.london.edu", false, 72.0],

  // ==================== 🇨🇦 CANADA (+16) ====================
  ["dalhousie", "달하우지 대학교", "Dalhousie University", "Dalhousie", "Canada", "CA", "CA", "Halifax", 44.6366, -63.5917, "#FFD400", "https://www.dal.ca", true, 54.0],
  ["uvic", "빅토리아 대학교", "University of Victoria", "UVic", "Canada", "CA", "CA", "Victoria", 48.4634, -123.3117, "#005493", "https://www.uvic.ca", false, 52.0],
  ["york-ca", "요크 대학교", "York University", "York CA", "Canada", "CA", "CA", "Toronto", 43.7735, -79.5019, "#E31837", "https://www.yorku.ca", false, 49.0],
  ["carleton-ca", "칼턴 대학교 (캐나다)", "Carleton University", "Carleton CA", "Canada", "CA", "CA", "Ottawa", 45.3876, -75.6960, "#CF112D", "https://carleton.ca", false, 48.0],
  ["concordia", "콩코디아 대학교", "Concordia University", "Concordia", "Canada", "CA", "CA", "Montreal", 45.4972, -73.5789, "#912338", "https://www.concordia.ca", false, 50.0],
  ["ulaval", "라발 대학교", "Université Laval", "Laval", "Canada", "CA", "CA", "Quebec City", 46.7817, -71.2747, "#E30513", "https://www.ulaval.ca", true, 53.0],
  ["guelph", "구엘프 대학교", "University of Guelph", "Guelph", "Canada", "CA", "CA", "Guelph", 43.5327, -80.2262, "#C20430", "https://www.uoguelph.ca", false, 51.0],
  ["manitoba", "매니토바 대학교", "University of Manitoba", "Manitoba", "Canada", "CA", "CA", "Winnipeg", 49.8075, -97.1366, "#4F2C1D", "https://umanitoba.ca", true, 52.0],
  ["usask", "서스캐처원 대학교", "University of Saskatchewan", "USask", "Canada", "CA", "CA", "Saskatoon", 52.1334, -106.6314, "#0B6A41", "https://www.usask.ca", true, 50.0],
  ["mun", "메모리얼 대학교", "Memorial University of Newfoundland", "MUN", "Canada", "CA", "CA", "St. John's", 47.5733, -52.7351, "#862633", "https://www.mun.ca", true, 49.0],
  ["tmu", "토론토 메트로폴리탄 대학교", "Toronto Metropolitan University", "TMU", "Canada", "CA", "CA", "Toronto", 43.6577, -79.3788, "#004C9B", "https://www.torontomu.ca", false, 48.0],
  ["laurier", "윌프리드 로리에 대학교", "Wilfrid Laurier University", "Laurier", "Canada", "CA", "CA", "Waterloo", 43.4738, -80.5275, "#330072", "https://www.wlu.ca", false, 49.0],
  ["usherbrooke", "셰르브루크 대학교", "Université de Sherbrooke", "Sherbrooke", "Canada", "CA", "CA", "Sherbrooke", 45.3790, -71.9293, "#00A759", "https://www.usherbrooke.ca", true, 51.0],
  ["uwindsor", "윈저 대학교", "University of Windsor", "Windsor", "Canada", "CA", "CA", "Windsor", 42.3043, -83.0660, "#005596", "https://www.uwindsor.ca", false, 45.0],
  ["unb", "뉴브런즈윅 대학교", "University of New Brunswick", "UNB", "Canada", "CA", "CA", "Fredericton", 45.9482, -66.6416, "#CC0000", "https://www.unb.ca", false, 47.0],
  ["brock", "브록 대학교", "Brock University", "Brock", "Canada", "CA", "CA", "St. Catharines", 43.1176, -79.2477, "#CC0000", "https://brocku.ca", false, 45.0],

  // ==================== 🇦🇺🇳🇿 AUSTRALIA & NEW ZEALAND (+15) ====================
  ["macquarie", "맥쿼리 대학교", "Macquarie University", "Macquarie", "Australia", "AU", "AU", "Sydney", -33.7738, 151.1126, "#A6192E", "https://www.mq.edu.au", true, 54.0],
  ["qut", "퀸즐랜드 공과대학교 (QUT)", "Queensland University of Technology", "QUT", "Australia", "AU", "AU", "Brisbane", -27.4772, 153.0285, "#00407A", "https://www.qut.edu.au", false, 53.0],
  ["curtin", "커틴 대학교", "Curtin University", "Curtin", "Australia", "AU", "AU", "Perth", -32.0062, 115.8944, "#CC9900", "https://www.curtin.edu.au", true, 52.0],
  ["deakin", "디킨 대학교", "Deakin University", "Deakin", "Australia", "AU", "AU", "Melbourne", -37.8479, 145.1149, "#007A87", "https://www.deakin.edu.au", true, 51.0],
  ["griffith", "그리피스 대학교", "Griffith University", "Griffith", "Australia", "AU", "AU", "Brisbane", -27.5529, 153.0510, "#C02424", "https://www.griffith.edu.au", true, 50.0],
  ["uow", "울런공 대학교", "University of Wollongong", "UOW", "Australia", "AU", "AU", "Wollongong", -34.4054, 150.8784, "#001641", "https://www.uow.edu.au", true, 51.0],
  ["newcastle-au", "뉴캐슬 대학교 (호주)", "University of Newcastle", "UON", "Australia", "AU", "AU", "Newcastle", -32.8928, 151.7044, "#005EB8", "https://www.newcastle.edu.au", true, 49.0],
  ["latrobe", "라트로브 대학교", "La Trobe University", "La Trobe", "Australia", "AU", "AU", "Melbourne", -37.7209, 145.0480, "#E2231A", "https://www.latrobe.edu.au", false, 48.0],
  ["swinburne", "스윈번 공과대학교", "Swinburne University of Technology", "Swinburne", "Australia", "AU", "AU", "Melbourne", -37.8221, 145.0389, "#E31937", "https://www.swinburne.edu.au", false, 48.0],
  ["utas", "태즈메이니아 대학교", "University of Tasmania", "UTAS", "Australia", "AU", "AU", "Hobart", -42.9042, 147.3267, "#C8102E", "https://www.utas.edu.au", true, 47.0],
  ["flinders", "플린더스 대학교", "Flinders University", "Flinders", "Australia", "AU", "AU", "Adelaide", -35.0257, 138.5716, "#FFD300", "https://www.flinders.edu.au", true, 47.0],
  ["vuw", "빅토리아 대학교 웰링턴", "Victoria University of Wellington", "VUW", "New Zealand", "NZ", "AU", "Wellington", -41.2901, 174.7678, "#115737", "https://www.wgtn.ac.nz", false, 53.0],
  ["canterbury-nz", "캔터베리 대학교", "University of Canterbury", "UC NZ", "New Zealand", "NZ", "AU", "Christchurch", -43.5235, 172.5831, "#C8102E", "https://www.canterbury.ac.nz", false, 51.0],
  ["massey", "매시 대학교", "Massey University", "Massey", "New Zealand", "NZ", "AU", "Palmerston North", -40.3860, 175.6197, "#003B71", "https://www.massey.ac.nz", false, 49.0],
  ["waikato", "와이카토 대학교", "University of Waikato", "Waikato", "New Zealand", "NZ", "AU", "Hamilton", -37.7889, 175.3177, "#BE0403", "https://www.waikato.ac.nz", false, 48.0],

  // ==================== 🇪🇺 EUROPE (+96 across existing & 25 NEW countries!) ====================
  // Germany (+10)
  ["stuttgart", "슈투트가르트 대학교", "University of Stuttgart", "Stuttgart", "Germany", "DE", "EU", "Stuttgart", 48.7455, 9.1066, "#004191", "https://www.uni-stuttgart.de/en", false, 62.0],
  ["hamburg", "함부르크 대학교", "University of Hamburg", "Hamburg", "Germany", "DE", "EU", "Hamburg", 53.5669, 9.9840, "#0271BB", "https://www.uni-hamburg.de/en", true, 60.0],
  ["cologne", "쾰른 대학교", "University of Cologne", "Cologne", "Germany", "DE", "EU", "Cologne", 50.9282, 6.9286, "#003C6A", "https://www.uni-koeln.de/en", true, 61.0],
  ["tuebingen", "튀빙겐 대학교", "University of Tübingen", "Tübingen", "Germany", "DE", "EU", "Tübingen", 48.5245, 9.0596, "#A51E37", "https://uni-tuebingen.de/en", true, 63.0],
  ["goettingen", "괴팅겐 대학교", "University of Göttingen", "Göttingen", "Germany", "DE", "EU", "Göttingen", 51.5413, 9.9355, "#153268", "https://www.uni-goettingen.de/en", true, 62.0],
  ["tu-dresden", "드레스덴 공과대학교", "TU Dresden", "TU Dresden", "Germany", "DE", "EU", "Dresden", 51.0280, 13.7267, "#002557", "https://tu-dresden.de", true, 61.0],
  ["frankfurt-goethe", "프랑크푸르트 괴테 대학교", "Goethe University Frankfurt", "Goethe Univ", "Germany", "DE", "EU", "Frankfurt", 50.1268, 8.6673, "#00618F", "https://www.goethe-university-frankfurt.de", true, 59.0],
  ["fau-erlangen", "에를랑겐-뉘른베르크 대학교", "FAU Erlangen-Nürnberg", "FAU", "Germany", "DE", "EU", "Erlangen", 49.5980, 11.0042, "#04316A", "https://www.fau.eu", true, 58.0],
  ["muenster", "뮌스터 대학교", "University of Münster", "Münster", "Germany", "DE", "EU", "Münster", 51.9636, 7.6131, "#006E89", "https://www.uni-muenster.de/en", true, 58.0],
  ["tu-darmstadt", "다름슈타트 공과대학교", "TU Darmstadt", "TU Darmstadt", "Germany", "DE", "EU", "Darmstadt", 49.8749, 8.6563, "#004E8A", "https://www.tu-darmstadt.de", false, 60.0],
  // France (+8)
  ["paris-cite", "파리 시테 대학교", "Université Paris Cité", "Paris Cité", "France", "FR", "EU", "Paris", 48.8559, 2.3382, "#8A1538", "https://u-paris.fr/en", true, 65.0],
  ["ens-lyon", "리옹 고등사범학교 (ENS Lyon)", "École Normale Supérieure de Lyon", "ENS Lyon", "France", "FR", "EU", "Lyon", 45.7332, 4.8273, "#003A70", "https://www.ens-lyon.fr/en", false, 74.0],
  ["grenoble-alpes", "그르노블 알프스 대학교", "Université Grenoble Alpes", "UGA France", "France", "FR", "EU", "Grenoble", 45.1932, 5.7681, "#E84E0F", "https://www.univ-grenoble-alpes.fr/english", true, 60.0],
  ["strasbourg", "스트라스부르 대학교", "University of Strasbourg", "Strasbourg", "France", "FR", "EU", "Strasbourg", 48.5800, 7.7647, "#004B87", "https://en.unistra.fr", true, 61.0],
  ["aix-marseille", "엑스-마르세유 대학교", "Aix-Marseille University", "AMU", "France", "FR", "EU", "Marseille", 43.2932, 5.3578, "#0065BD", "https://www.univ-amu.fr/en", true, 58.0],
  ["escp", "ESCP 비즈니스 스쿨", "ESCP Business School", "ESCP", "France", "FR", "EU", "Paris", 48.8644, 2.3806, "#2C1A78", "https://escp.eu", false, 68.0],
  ["edhec", "EDHEC 비즈니스 스쿨", "EDHEC Business School", "EDHEC", "France", "FR", "EU", "Lille", 50.6730, 3.1665, "#003B70", "https://www.edhec.edu/en", false, 64.0],
  ["bordeaux", "보르도 대학교", "University of Bordeaux", "Bordeaux", "France", "FR", "EU", "Bordeaux", 44.8069, -0.6056, "#009DE0", "https://www.u-bordeaux.com", true, 57.0],
  // Italy, Spain, Netherlands, Switzerland, Nordics, Belgium, Ireland, Austria, Portugal (+25)
  ["unimi", "밀라노 대학교", "University of Milan", "UniMi", "Italy", "IT", "EU", "Milan", 45.4602, 9.1945, "#003B70", "https://www.unimi.it/en", true, 61.0],
  ["pisa", "피사 대학교", "University of Pisa", "Pisa", "Italy", "IT", "EU", "Pisa", 43.7161, 10.3983, "#003B71", "https://www.unipi.it/index.php/english", true, 60.0],
  ["sns-pisa", "피사 고등사범학교", "Scuola Normale Superiore", "SNS Pisa", "Italy", "IT", "EU", "Pisa", 43.7196, 10.4003, "#003366", "https://www.sns.it/en", false, 78.0],
  ["naples", "나폴리 페데리코 2세 대학교", "University of Naples Federico II", "Federico II", "Italy", "IT", "EU", "Naples", 40.8471, 14.2564, "#004B87", "https://www.unina.it/en_GB", true, 58.0],
  ["florence", "피렌체 대학교", "University of Florence", "UniFi", "Italy", "IT", "EU", "Florence", 43.7779, 11.2587, "#005B94", "https://www.unifi.it/en", true, 57.0],
  ["upc-spain", "카탈루냐 공과대학교 (UPC)", "Universitat Politècnica de Catalunya", "UPC", "Spain", "ES", "EU", "Barcelona", 41.3894, 2.1135, "#007BC0", "https://www.upc.edu/en", false, 60.0],
  ["uc3m", "마드리드 카를로스 3세 대학교", "Universidad Carlos III de Madrid", "UC3M", "Spain", "ES", "EU", "Madrid", 40.3324, -3.7654, "#000E78", "https://www.uc3m.es/home", false, 59.0],
  ["navarra", "나바라 대학교", "University of Navarra", "Navarra", "Spain", "ES", "EU", "Pamplona", 42.8012, -1.6606, "#003C71", "https://en.unav.edu", true, 62.0],
  ["esade", "에사데 비즈니스 스쿨", "ESADE Business School", "ESADE", "Spain", "ES", "EU", "Barcelona", 41.3917, 2.1157, "#002B5C", "https://www.esade.edu/en", false, 67.0],
  ["iese", "IESE 비즈니스 스쿨", "IESE Business School", "IESE", "Spain", "ES", "EU", "Barcelona", 41.3941, 2.1066, "#D6001C", "https://www.iese.edu", false, 71.0],
  ["wageningen", "바헤닝언 대학교", "Wageningen University & Research", "WUR", "Netherlands", "NL", "EU", "Wageningen", 51.9851, 5.6637, "#34B233", "https://www.wur.nl/en", false, 68.0],
  ["vu-amsterdam", "암스테르담 자유대학교", "Vrije Universiteit Amsterdam", "VU Amsterdam", "Netherlands", "NL", "EU", "Amsterdam", 52.3338, 4.8657, "#0077B3", "https://vu.nl/en", true, 60.0],
  ["maastricht", "마스트리흐트 대학교", "Maastricht University", "Maastricht", "Netherlands", "NL", "EU", "Maastricht", 50.8473, 5.6873, "#001C3D", "https://www.maastrichtuniversity.nl", true, 61.0],
  ["radboud", "라드바우드 대학교", "Radboud University", "Radboud", "Netherlands", "NL", "EU", "Nijmegen", 51.8194, 5.8653, "#E3000B", "https://www.ru.nl/en", true, 59.0],
  ["twente", "트벤테 대학교", "University of Twente", "UTwente", "Netherlands", "NL", "EU", "Enschede", 52.2426, 6.8515, "#000000", "https://www.utwente.nl/en", false, 60.0],
  ["tilburg", "틸뷔르흐 대학교", "Tilburg University", "Tilburg", "Netherlands", "NL", "EU", "Tilburg", 51.5632, 5.0434, "#003366", "https://www.tilburguniversity.edu", false, 59.0],
  ["hsg", "장크트갈렌 대학교 (HSG)", "University of St. Gallen", "HSG", "Switzerland", "CH", "EU", "St. Gallen", 47.4317, 9.3746, "#00802F", "https://www.unisg.ch/en", false, 72.0],
  ["unibe", "베른 대학교", "University of Bern", "UniBE", "Switzerland", "CH", "EU", "Bern", 46.9504, 7.4381, "#E6002E", "https://www.unibe.ch/index_eng.html", true, 64.0],
  ["unil", "로잔 대학교", "University of Lausanne", "UNIL", "Switzerland", "CH", "EU", "Lausanne", 46.5226, 6.5794, "#008CCC", "https://www.unil.ch/index.html", true, 64.0],
  ["karolinska", "카롤린스카 의과대학", "Karolinska Institutet", "Karolinska", "Sweden", "SE", "EU", "Stockholm", 59.3489, 18.0233, "#870052", "https://ki.se/en", true, 78.0],
  ["stockholm-u", "스톡홀름 대학교", "Stockholm University", "SU", "Sweden", "SE", "EU", "Stockholm", 59.3652, 18.0550, "#002F5F", "https://www.su.se/english", false, 62.0],
  ["chalmers", "찰머스 공과대학교", "Chalmers University of Technology", "Chalmers", "Sweden", "SE", "EU", "Gothenburg", 57.6899, 11.9742, "#005596", "https://www.chalmers.se/en", false, 66.0],
  ["gothenburg", "예테보리 대학교", "University of Gothenburg", "GU", "Sweden", "SE", "EU", "Gothenburg", 57.6987, 11.9711, "#004B89", "https://www.gu.se/en", true, 59.0],
  ["aarhus", "오르후스 대학교", "Aarhus University", "Aarhus", "Denmark", "DK", "EU", "Aarhus", 56.1681, 10.2030, "#002546", "https://international.au.dk", true, 62.0],
  ["ntnu-no", "노르웨이 과학기술대학교 (NTNU)", "Norwegian University of Science and Technology", "NTNU", "Norway", "NO", "EU", "Trondheim", 63.4194, 10.4021, "#00509E", "https://www.ntnu.edu", true, 64.0],
  ["uib-no", "베르겐 대학교", "University of Bergen", "UiB", "Norway", "NO", "EU", "Bergen", 60.3880, 5.3216, "#CF3C3A", "https://www.uib.no/en", true, 60.0],
  ["turku", "투르쿠 대학교", "University of Turku", "Turku", "Finland", "FI", "EU", "Turku", 60.4545, 22.2856, "#005596", "https://www.utu.fi/en", true, 58.0],
  ["uclouvain", "루뱅 가톨릭 대학교", "UCLouvain", "UCLouvain", "Belgium", "BE", "EU", "Louvain-la-Neuve", 50.6696, 4.6156, "#00214E", "https://uclouvain.be/en", true, 61.0],
  ["ulb", "브뤼셀 자유대학교", "Université libre de Bruxelles", "ULB", "Belgium", "BE", "EU", "Brussels", 50.8124, 4.3822, "#004C97", "https://www.ulb.be/en", true, 59.0],
  ["antwerp", "안트베르펜 대학교", "University of Antwerp", "UAntwerp", "Belgium", "BE", "EU", "Antwerp", 51.2225, 4.4106, "#003B71", "https://www.uantwerpen.be/en", true, 58.0],
  ["galway", "골웨이 대학교", "University of Galway", "Galway", "Ireland", "IE", "EU", "Galway", 53.2792, -9.0619, "#A80050", "https://www.universityofgalway.ie", true, 57.0],
  ["ucc-ie", "코크 대학교", "University College Cork", "UCC", "Ireland", "IE", "EU", "Cork", 51.8934, -8.4922, "#003B5C", "https://www.ucc.ie/en", true, 57.0],
  ["graz", "그라츠 대학교", "University of Graz", "Graz", "Austria", "AT", "EU", "Graz", 47.0778, 15.4496, "#FFCE00", "https://www.uni-graz.at/en", false, 57.0],
  ["innsbruck", "인스브루크 대학교", "University of Innsbruck", "Innsbruck", "Austria", "AT", "EU", "Innsbruck", 47.2633, 11.3845, "#003361", "https://www.uibk.ac.at/en", false, 58.0],
  ["uporto", "포르투 대학교", "University of Porto", "UPorto", "Portugal", "PT", "EU", "Porto", 41.1470, -8.6159, "#8C2D19", "https://www.up.pt/portal/en", true, 61.0],
  ["coimbra", "코임브라 대학교", "University of Coimbra", "Coimbra", "Portugal", "PT", "EU", "Coimbra", 40.2073, -8.4265, "#003B71", "https://www.uc.pt/en", true, 59.0],
  ["jagiellonian", "야기엘론스키 대학교", "Jagiellonian University", "Jagiellonian", "Poland", "PL", "EU", "Krakow", 50.0610, 19.9333, "#003875", "https://en.uj.edu.pl", true, 61.0],
  ["ctu-prague", "프라하 체코 공과대학교", "Czech Technical University in Prague", "CTU Prague", "Czech Republic", "CZ", "EU", "Prague", 50.1030, 14.3914, "#0065BD", "https://www.cvut.cz/en", false, 60.0],
  // NEW European Countries (+25 countries!)
  ["elte", "외트뵈시 로란드 대학교 (ELTE)", "Eötvös Loránd University", "ELTE", "Hungary", "HU", "EU", "Budapest", 47.4908, 19.0589, "#003B71", "https://www.elte.hu/en", false, 59.0],
  ["bme-hu", "부다페스트 공과대학교", "Budapest University of Technology and Economics", "BME", "Hungary", "HU", "EU", "Budapest", 47.4813, 19.0556, "#862633", "https://www.bme.hu/?language=en", false, 60.0],
  ["semmelweis", "제멜바이스 의과대학교", "Semmelweis University", "Semmelweis", "Hungary", "HU", "EU", "Budapest", 47.4883, 19.0672, "#004B87", "https://semmelweis.hu/english", true, 66.0],
  ["nkua", "아테네 국립 카포디스트리아스 대학교", "National and Kapodistrian University of Athens", "NKUA", "Greece", "GR", "EU", "Athens", 37.9809, 23.7336, "#003C71", "https://en.uoa.gr", true, 60.0],
  ["ntua", "아테네 국립 공과대학교", "National Technical University of Athens", "NTUA", "Greece", "GR", "EU", "Athens", 37.9781, 23.7836, "#1E3A5F", "https://www.ntua.gr/en", false, 62.0],
  ["unibuc", "부쿠레슈티 대학교", "University of Bucharest", "UniBuc", "Romania", "RO", "EU", "Bucharest", 44.4355, 26.1010, "#003366", "https://unibuc.ro/?lang=en", false, 56.0],
  ["ubb-ro", "바베슈-볼야이 대학교", "Babeș-Bolyai University", "UBB", "Romania", "RO", "EU", "Cluj-Napoca", 46.7679, 23.5916, "#003B71", "https://www.ubbcluj.ro/en", false, 57.0],
  ["sofia-u", "소피아 대학교", "Sofia University St. Kliment Ohridski", "Sofia Univ", "Bulgaria", "BG", "EU", "Sofia", 42.6935, 23.3346, "#8C1D40", "https://www.uni-sofia.bg/index.php/eng", true, 56.0],
  ["zagreb-u", "자그레브 대학교", "University of Zagreb", "Zagreb", "Croatia", "HR", "EU", "Zagreb", 45.8105, 15.9698, "#003366", "https://www.unizg.hr/homepage", true, 57.0],
  ["belgrade-u", "베오그라드 대학교", "University of Belgrade", "Belgrade", "Serbia", "RS", "EU", "Belgrade", 44.8184, 20.4573, "#8B1A1A", "https://www.bg.ac.rs/en", true, 58.0],
  ["ljubljana-u", "류블랴나 대학교", "University of Ljubljana", "Ljubljana", "Slovenia", "SI", "EU", "Ljubljana", 46.0493, 14.5042, "#E31B23", "https://www.uni-lj.si/eng", true, 60.0],
  ["comenius-sk", "코메니우스 대학교", "Comenius University Bratislava", "Comenius", "Slovakia", "SK", "EU", "Bratislava", 48.1411, 17.1160, "#004A8F", "https://uniba.sk/en", true, 56.0],
  ["tartu", "타르투 대학교", "University of Tartu", "Tartu", "Estonia", "EE", "EU", "Tartu", 58.3811, 26.7199, "#003B71", "https://ut.ee/en", true, 63.0],
  ["taltech", "탈린 공과대학교", "Tallinn University of Technology", "TalTech", "Estonia", "EE", "EU", "Tallinn", 59.3956, 24.6716, "#AA1352", "https://taltech.ee/en", false, 58.0],
  ["latvia-u", "라트비아 대학교", "University of Latvia", "UL Latvia", "Latvia", "LV", "EU", "Riga", 56.9508, 24.1162, "#002B5C", "https://www.lu.lv/en", true, 55.0],
  ["vilnius-u", "빌뉴스 대학교", "Vilnius University", "Vilnius", "Lithuania", "LT", "EU", "Vilnius", 54.6826, 25.2877, "#78003F", "https://www.vu.lt/en", true, 59.0],
  ["iceland-u", "아이슬란드 대학교", "University of Iceland", "UI Iceland", "Iceland", "IS", "EU", "Reykjavik", 64.1404, -21.9495, "#10099F", "https://english.hi.is", true, 60.0],
  ["luxembourg-u", "룩셈부르크 대학교", "University of Luxembourg", "Uni.lu", "Luxembourg", "LU", "EU", "Esch-sur-Alzette", 49.5045, 5.9488, "#00A1DE", "https://www.uni.lu/en", true, 62.0],
  ["cyprus-u", "키프로스 대학교", "University of Cyprus", "UCY", "Cyprus", "CY", "EU", "Nicosia", 35.1445, 33.4114, "#E07A00", "https://www.ucy.ac.cy/?lang=en", true, 57.0],
  ["malta-u", "몰타 대학교", "University of Malta", "UM Malta", "Malta", "MT", "EU", "Msida", 35.9022, 14.4836, "#A6192E", "https://www.um.edu.mt", true, 56.0],
  ["knu-ua", "키이우 타라스 셰우첸코 국립대학교", "Taras Shevchenko National University of Kyiv", "KNU Kyiv", "Ukraine", "UA", "EU", "Kyiv", 50.4419, 30.5108, "#A6192E", "https://knu.ua/en", true, 60.0],
  ["msu-ru", "모스크바 국립대학교 (MSU)", "Lomonosov Moscow State University", "MSU Russia", "Russia", "RU", "EU", "Moscow", 55.7033, 37.5309, "#003B71", "https://www.msu.ru/en", true, 72.0],
  ["hse-ru", "러시아 고등경제대학교 (HSE)", "HSE University", "HSE", "Russia", "RU", "EU", "Moscow", 55.7615, 37.6334, "#0F2D69", "https://www.hse.ru/en", false, 66.0],
  ["mipt-ru", "모스크바 물리기술대학교 (MIPT)", "Moscow Institute of Physics and Technology", "MIPT", "Russia", "RU", "EU", "Dolgoprudny", 55.9297, 37.5186, "#0055A4", "https://mipt.ru/english", false, 71.0],
  ["spbu-ru", "상트페테르부르크 국립대학교", "Saint Petersburg State University", "SPbU", "Russia", "RU", "EU", "Saint Petersburg", 59.9419, 30.2994, "#9F2D20", "https://english.spbu.ru", true, 67.0],
  ["bsu-by", "벨라루스 국립대학교", "Belarusian State University", "BSU", "Belarus", "BY", "EU", "Minsk", 53.8939, 27.5469, "#003876", "https://bsu.by/en", false, 56.0],
  ["tsu-ge", "트빌리시 국립대학교", "Tbilisi State University", "TSU", "Georgia", "GE", "EU", "Tbilisi", 41.7094, 44.7777, "#003366", "https://www.tsu.ge/en", true, 57.0],
  ["ysu-am", "예레반 국립대학교", "Yerevan State University", "YSU", "Armenia", "AM", "EU", "Yerevan", 40.1815, 44.5262, "#003366", "https://www.ysu.am/en", false, 56.0],
  ["baku-az", "바쿠 국립대학교", "Baku State University", "BSU Baku", "Azerbaijan", "AZ", "EU", "Baku", 40.3755, 49.8118, "#0055A4", "https://bsu.edu.az/en", false, 55.0],
  ["sarajevo-ba", "사라예보 대학교", "University of Sarajevo", "UNSA", "Bosnia and Herzegovina", "BA", "EU", "Sarajevo", 43.8563, 18.4131, "#003B71", "https://www.unsa.ba/en", true, 54.0],
  ["ukim-mk", "스코페 성 키릴-메토디우스 대학교", "Ss. Cyril and Methodius University in Skopje", "UKIM", "North Macedonia", "MK", "EU", "Skopje", 42.0005, 21.4419, "#8B1A1A", "https://www.ukim.edu.mk/en_index.php", true, 54.0],
  ["tirana-al", "티라나 대학교", "University of Tirana", "UT Albania", "Albania", "AL", "EU", "Tirana", 41.3168, 19.8213, "#003366", "https://unitir.edu.al", false, 53.0],
  ["usm-md", "몰도바 국립대학교", "Moldova State University", "USM", "Moldova", "MD", "EU", "Chisinau", 47.0192, 28.8235, "#003B71", "https://usm.md", false, 53.0],

  // ==================== 🇰🇷 SOUTH KOREA (+12 additional accredited) ====================
  ["hallym-u", "한림대학교", "Hallym University", "한림대", "South Korea", "KR", "KR", "Chuncheon", 37.8863, 127.7379, "#004A98", "https://www.hallym.ac.kr", true, 55.0],
  ["catholic-u", "가톨릭대학교", "Catholic University of Korea", "가톨릭대", "South Korea", "KR", "KR", "Bucheon", 37.4864, 126.8016, "#003876", "https://www.catholic.ac.kr", true, 60.0],
  ["ulsan-u", "울산대학교", "University of Ulsan", "울산대", "South Korea", "KR", "KR", "Ulsan", 35.5438, 129.2563, "#005BAC", "https://www.ulsan.ac.kr", true, 58.0],
  ["suwon-u", "수원대학교", "University of Suwon", "수원대", "South Korea", "KR", "KR", "Hwaseong", 37.2111, 126.9794, "#003876", "https://www.suwon.ac.kr", false, 45.0],
  ["khu-global", "한국외대 글로벌캠퍼스", "HUFS Global Campus", "외대글로벌", "South Korea", "KR", "KR", "Yongin", 37.3372, 127.2654, "#002D56", "https://www.hufs.ac.kr", false, 52.0],
  ["changwon-u", "창원대학교", "Changwon National University", "창원대", "South Korea", "KR", "KR", "Changwon", 35.2456, 128.6919, "#004A98", "https://www.changwon.ac.kr", false, 50.0],
  ["kumoh", "금오공과대학교", "Kumoh National Institute of Technology", "금오공대", "South Korea", "KR", "KR", "Gumi", 36.1456, 128.3935, "#004B87", "https://www.kumoh.ac.kr", false, 52.0],
  ["hanbat", "한밭대학교", "Hanbat National University", "한밭대", "South Korea", "KR", "KR", "Daejeon", 36.3511, 127.3005, "#003C71", "https://www.hanbat.ac.kr", false, 50.0],
  ["kongju", "공주대학교", "Kongju National University", "공주대", "South Korea", "KR", "KR", "Gongju", 36.4694, 127.1404, "#005BAC", "https://www.kongju.ac.kr", false, 50.0],
  ["hannam", "한남대학교", "Hannam University", "한남대", "South Korea", "KR", "KR", "Daejeon", 36.3547, 127.4215, "#8C1D40", "https://www.hannam.ac.kr", false, 48.0],
  ["deu", "동의대학교", "Dong-eui University", "동의대", "South Korea", "KR", "KR", "Busan", 35.1422, 129.0342, "#004A98", "https://www.deu.ac.kr", true, 47.0],
  ["kbu-kr", "동서대학교", "Dongseo University", "동서대", "South Korea", "KR", "KR", "Busan", 35.1459, 129.0074, "#B5121B", "https://www.dongseo.ac.kr", false, 46.0],

  // ==================== 🇯🇵 JAPAN (+16) ====================
  ["kanazawa", "가나자와 대학교", "Kanazawa University", "Kanazawa", "Japan", "JP", "JP", "Kanazawa", 36.5446, 136.7097, "#004A8F", "https://www.kanazawa-u.ac.jp/e", true, 63.0],
  ["okayama", "오카야마 대학교", "Okayama University", "Okayama", "Japan", "JP", "JP", "Okayama", 34.6876, 133.9225, "#005BAC", "https://www.okayama-u.ac.jp/index_e.html", true, 62.0],
  ["kumamoto", "구마모토 대학교", "Kumamoto University", "Kumamoto", "Japan", "JP", "JP", "Kumamoto", 32.8142, 130.7276, "#8C1D40", "https://ewww.kumamoto-u.ac.jp", true, 60.0],
  ["nagasaki", "나가사키 대학교", "Nagasaki University", "Nagasaki", "Japan", "JP", "JP", "Nagasaki", 32.7858, 129.8655, "#004A8F", "https://www.nagasaki-u.ac.jp/en", true, 59.0],
  ["niigata", "니가타 대학교", "Niigata University", "Niigata", "Japan", "JP", "JP", "Niigata", 37.8685, 138.9404, "#00693E", "https://www.niigata-u.ac.jp/en", true, 58.0],
  ["shinshu", "신슈 대학교", "Shinshu University", "Shinshu", "Japan", "JP", "JP", "Matsumoto", 36.2512, 137.9794, "#006837", "https://www.shinshu-u.ac.jp/english", true, 58.0],
  ["tmu-jp", "도쿄도립대학교", "Tokyo Metropolitan University", "TMU Tokyo", "Japan", "JP", "JP", "Hachioji, Tokyo", 35.6197, 139.3812, "#005BAC", "https://www.tmu.ac.jp/english", false, 63.0],
  ["omu-jp", "오사카공립대학교", "Osaka Metropolitan University", "OMU", "Japan", "JP", "JP", "Osaka", 34.5917, 135.5050, "#003C71", "https://www.omu.ac.jp/en", true, 64.0],
  ["ycu-jp", "요코하마시립대학교", "Yokohama City University", "YCU", "Japan", "JP", "JP", "Yokohama", 35.3324, 139.6197, "#004A8F", "https://www.yokohama-cu.ac.jp/english", true, 62.0],
  ["ochanomizu", "오차노미즈 여자대학교", "Ochanomizu University", "Ochanomizu", "Japan", "JP", "JP", "Tokyo", 35.7192, 139.7313, "#6B3FA0", "https://www.ocha.ac.jp/en", false, 67.0],
  ["gakushuin", "가쿠슈인 대학교", "Gakushuin University", "Gakushuin", "Japan", "JP", "JP", "Tokyo", 35.7176, 139.7087, "#002B5C", "https://www.univ.gakushuin.ac.jp/en", false, 53.0],
  ["seikei", "세이케이 대학교", "Seikei University", "Seikei", "Japan", "JP", "JP", "Musashino, Tokyo", 35.7115, 139.5734, "#003B71", "https://www.seikei.ac.jp/university/english", false, 48.0],
  ["kindai", "긴키 대학교 (킨다이)", "Kindai University", "Kindai", "Japan", "JP", "JP", "Higashiosaka", 34.6512, 135.5880, "#003C71", "https://www.kindai.ac.jp/english", true, 50.0],
  ["toyo-jp", "도요 대학교", "Toyo University", "Toyo", "Japan", "JP", "JP", "Tokyo", 35.7224, 139.7495, "#003875", "https://www.toyo.ac.jp/en", false, 46.0],
  ["shibaura", "시바우라 공업대학교", "Shibaura Institute of Technology", "SIT Japan", "Japan", "JP", "JP", "Tokyo", 35.6606, 139.7945, "#00693E", "https://www.shibaura-it.ac.jp/en", false, 52.0],
  ["nanzan", "난잔 대학교", "Nanzan University", "Nanzan", "Japan", "JP", "JP", "Nagoya", 35.1476, 136.9609, "#004B87", "https://www.nanzan-u.ac.jp/English", false, 50.0],

  // ==================== 🇨🇳 CHINA (+18) ====================
  ["csu-cn", "중난 대학교", "Central South University", "CSU", "China", "CN", "CN", "Changsha", 28.1726, 112.9367, "#004B97", "https://en.csu.edu.cn", true, 66.0],
  ["dlut", "다롄 이공대학교", "Dalian University of Technology", "DLUT", "China", "CN", "CN", "Dalian", 38.8825, 121.5290, "#004B87", "https://en.dlut.edu.cn", false, 65.0],
  ["jlu-cn", "지린 대학교", "Jilin University", "JLU", "China", "CN", "CN", "Changchun", 43.8213, 125.2757, "#003B71", "https://global.jlu.edu.cn", true, 64.0],
  ["hnu-cn", "후난 대학교", "Hunan University", "HNU", "China", "CN", "CN", "Changsha", 28.1804, 112.9447, "#9E1B32", "https://www-en.hnu.edu.cn", false, 65.0],
  ["cqu", "충칭 대학교", "Chongqing University", "CQU", "China", "CN", "CN", "Chongqing", 29.5665, 106.4633, "#005BAC", "https://english.cqu.edu.cn", true, 64.0],
  ["uestc", "중국 전자과학기술대학교", "University of Electronic Science and Technology of China", "UESTC", "China", "CN", "CN", "Chengdu", 30.7524, 103.9333, "#004A8F", "https://en.uestc.edu.cn", true, 68.0],
  ["nwpu", "서북공업대학교", "Northwestern Polytechnical University", "NWPU", "China", "CN", "CN", "Xi'an", 34.2435, 108.9125, "#003B7B", "https://en.nwpu.edu.cn", false, 67.0],
  ["lzu-cn", "란저우 대학교", "Lanzhou University", "LZU", "China", "CN", "CN", "Lanzhou", 36.0468, 103.8588, "#004B87", "https://en.lzu.edu.cn", true, 62.0],
  ["sustech", "남방과학기술대학교 (SUSTech)", "Southern University of Science and Technology", "SUSTech", "China", "CN", "CN", "Shenzhen", 22.5968, 113.9985, "#E87722", "https://www.sustech.edu.cn/en", true, 70.0],
  ["westlake", "서호대학교 (Westlake)", "Westlake University", "Westlake", "China", "CN", "CN", "Hangzhou", 30.3082, 120.0642, "#003A70", "https://en.westlake.edu.cn", true, 72.0],
  ["shanghaitech", "상하이과기대학교", "ShanghaiTech University", "ShanghaiTech", "China", "CN", "CN", "Shanghai", 31.1795, 121.5920, "#A6192E", "https://www.shanghaitech.edu.cn/eng", false, 68.0],
  ["cuhk-sz", "홍콩중문대 선전 (CUHK-SZ)", "The Chinese University of Hong Kong, Shenzhen", "CUHK-SZ", "China", "CN", "CN", "Shenzhen", 22.6889, 114.2127, "#6E2B7E", "https://www.cuhk.edu.cn/en", true, 67.0],
  ["nyu-shanghai", "뉴욕대학교 상하이 (NYU Shanghai)", "NYU Shanghai", "NYU Shanghai", "China", "CN", "CN", "Shanghai", 31.1509, 121.4770, "#57068C", "https://shanghai.nyu.edu", false, 63.0],
  ["duke-kunshan", "듀크 쿤산 대학교", "Duke Kunshan University", "DKU", "China", "CN", "CN", "Kunshan", 31.4126, 120.9022, "#003087", "https://dukekunshan.edu.cn", false, 62.0],
  ["soochow-cn", "쑤저우 대학교", "Soochow University", "Soochow", "China", "CN", "CN", "Suzhou", 31.3075, 120.6407, "#A6192E", "https://eng.suda.edu.cn", true, 61.0],
  ["ucas", "중국과학원대학교 (UCAS)", "University of Chinese Academy of Sciences", "UCAS", "China", "CN", "CN", "Beijing", 40.4095, 116.6806, "#004B97", "https://english.ucas.ac.cn", true, 76.0],
  ["cau-cn", "중국농업대학교", "China Agricultural University", "CAU China", "China", "CN", "CN", "Beijing", 40.0020, 116.3565, "#00693E", "https://en.cau.edu.cn", false, 63.0],
  ["szu", "선전 대학교", "Shenzhen University", "SZU", "China", "CN", "CN", "Shenzhen", 22.5329, 113.9367, "#8C1D40", "https://en.szu.edu.cn", true, 63.0],

  // ==================== 🇮🇳 INDIA (+22) ====================
  ["iit-indore", "IIT 인도르", "IIT Indore", "IIT Indore", "India", "IN", "IN", "Indore", 22.5204, 75.9207, "#003B71", "https://www.iiti.ac.in", false, 69.0],
  ["iit-mandi", "IIT 만디", "IIT Mandi", "IIT Mandi", "India", "IN", "IN", "Mandi", 31.7754, 76.9861, "#004B87", "https://www.iitmandi.ac.in", false, 66.0],
  ["iit-ropar", "IIT 로파르", "IIT Ropar", "IIT Ropar", "India", "IN", "IN", "Rupnagar", 30.9686, 76.4733, "#003C71", "https://www.iitrpr.ac.in", false, 67.0],
  ["iit-gandhinagar", "IIT 간디나가르", "IIT Gandhinagar", "IITGN", "India", "IN", "IN", "Gandhinagar", 23.2114, 72.6842, "#005BAC", "https://iitgn.ac.in", false, 68.0],
  ["iit-patna", "IIT 파트나", "IIT Patna", "IIT Patna", "India", "IN", "IN", "Patna", 25.5356, 84.8513, "#003875", "https://www.iitp.ac.in", false, 66.0],
  ["iit-ism-dhanbad", "IIT (ISM) 단바드", "IIT (ISM) Dhanbad", "IIT Dhanbad", "India", "IN", "IN", "Dhanbad", 23.8143, 86.4412, "#004B87", "https://www.iitism.ac.in", false, 67.0],
  ["iit-jodhpur", "IIT 조드푸르", "IIT Jodhpur", "IITJ", "India", "IN", "IN", "Jodhpur", 26.4710, 73.1134, "#8C1D40", "https://www.iitj.ac.in", false, 66.0],
  ["nit-rourkela", "NIT 루르켈라", "NIT Rourkela", "NIT Rourkela", "India", "IN", "IN", "Rourkela", 22.2531, 84.9016, "#E65100", "https://www.nitrkl.ac.in", false, 64.0],
  ["nit-calicut", "NIT 캘리컷", "NIT Calicut", "NIT Calicut", "India", "IN", "IN", "Kozhikode", 11.3217, 75.9342, "#004B87", "https://nitc.ac.in", false, 63.0],
  ["mnnit-allahabad", "MNNIT 알라하바드", "MNNIT Allahabad", "MNNIT", "India", "IN", "IN", "Prayagraj", 25.4920, 81.8639, "#003B71", "https://www.mnnit.ac.in", false, 63.0],
  ["iiit-delhi", "IIIT 델리", "IIIT-Delhi", "IIITD", "India", "IN", "IN", "New Delhi", 28.5456, 77.2732, "#3FADA8", "https://www.iiitd.ac.in", false, 66.0],
  ["iiit-bangalore", "IIIT 방갈로르", "IIIT Bangalore", "IIITB", "India", "IN", "IN", "Bengaluru", 12.8448, 77.6632, "#003B71", "https://www.iiitb.ac.in", false, 67.0],
  ["iiit-allahabad", "IIIT 알라하바드", "IIIT Allahabad", "IIITA", "India", "IN", "IN", "Prayagraj", 25.4294, 81.7702, "#004A8F", "https://www.iiita.ac.in", false, 65.0],
  ["dtu-in", "델리 공과대학교 (DTU)", "Delhi Technological University", "DTU", "India", "IN", "IN", "New Delhi", 28.7499, 77.1176, "#8C1D40", "https://www.dtu.ac.in", false, 64.0],
  ["nsut-in", "네타지 수바스 공과대학교 (NSUT)", "Netaji Subhas University of Technology", "NSUT", "India", "IN", "IN", "New Delhi", 28.6100, 77.0379, "#003875", "https://www.nsut.ac.in", false, 63.0],
  ["jnu-in", "자와할랄 네루 대학교 (JNU)", "Jawaharlal Nehru University", "JNU", "India", "IN", "IN", "New Delhi", 28.5402, 77.1662, "#004B87", "https://www.jnu.ac.in", false, 66.0],
  ["bhu-in", "바나라스 힌두 대학교 (BHU)", "Banaras Hindu University", "BHU", "India", "IN", "IN", "Varanasi", 25.2677, 82.9913, "#E87722", "https://www.bhu.ac.in", true, 64.0],
  ["iim-calcutta", "IIM 캘커타", "IIM Calcutta", "IIMC", "India", "IN", "IN", "Kolkata", 22.4442, 88.3016, "#003B71", "https://www.iimcal.ac.in", false, 84.0],
  ["iim-lucknow", "IIM 러크나우", "IIM Lucknow", "IIML", "India", "IN", "IN", "Lucknow", 26.9301, 80.8966, "#004A8F", "https://www.iiml.ac.in", false, 78.0],
  ["iim-kozhikode", "IIM 코지코드", "IIM Kozhikode", "IIMK", "India", "IN", "IN", "Kozhikode", 11.2950, 75.8772, "#003C71", "https://www.iimk.ac.in", false, 76.0],
  ["isb-hyderabad", "인도 경영대학원 (ISB)", "Indian School of Business", "ISB", "India", "IN", "IN", "Hyderabad", 17.4347, 78.3407, "#003366", "https://www.isb.edu", false, 79.0],
  ["aiims-delhi", "전인도 의학연구소 (AIIMS Delhi)", "AIIMS New Delhi", "AIIMS Delhi", "India", "IN", "IN", "New Delhi", 28.5672, 77.2100, "#004B87", "https://www.aiims.edu", true, 92.0],

  // ==================== 🌏 REST OF ASIA (+36 across existing & 13 NEW countries!) ====================
  ["nccu-tw", "국립정치대학교 (대만)", "National Chengchi University", "NCCU", "Taiwan", "TW", "ASIA", "Taipei", 24.9875, 121.5761, "#003B71", "https://www.nccu.edu.tw", false, 64.0],
  ["ntust-tw", "국립대만과학기술대학교", "National Taiwan University of Science and Technology", "Taiwan Tech", "Taiwan", "TW", "ASIA", "Taipei", 25.0138, 121.5405, "#004A8F", "https://www.ntust.edu.tw", false, 63.0],
  ["ntnu-tw", "국립대만사범대학교", "National Taiwan Normal University", "NTNU Taiwan", "Taiwan", "TW", "ASIA", "Taipei", 25.0261, 121.5275, "#8C1D40", "https://en.ntnu.edu.tw", false, 61.0],
  ["lingnan-hk", "링난 대학교 (홍콩)", "Lingnan University", "Lingnan", "Hong Kong", "HK", "ASIA", "Hong Kong", 22.4106, 113.9827, "#C8102E", "https://www.ln.edu.hk", false, 56.0],
  ["um-macau", "마카오 대학교", "University of Macau", "UM Macau", "Macau", "MO", "ASIA", "Macau", 22.1297, 113.5488, "#003B71", "https://www.um.edu.mo", false, 62.0],
  ["sit-sg", "싱가포르 공과대학교 (SIT)", "Singapore Institute of Technology", "SIT", "Singapore", "SG", "ASIA", "Singapore", 1.4143, 103.9125, "#E31937", "https://www.singaporetech.edu.sg", false, 58.0],
  ["taylors-my", "테일러스 대학교 (말레이시아)", "Taylor's University", "Taylor's", "Malaysia", "MY", "ASIA", "Subang Jaya", 3.0626, 101.6168, "#C8102E", "https://university.taylors.edu.my", true, 54.0],
  ["thammasat", "탐마삿 대학교", "Thammasat University", "Thammasat", "Thailand", "TH", "ASIA", "Bangkok", 13.7563, 100.4902, "#C8102E", "https://tu.ac.th/en", true, 60.0],
  ["kasetsart", "까셋삿 대학교", "Kasetsart University", "Kasetsart", "Thailand", "TH", "ASIA", "Bangkok", 13.8476, 100.5696, "#00693E", "https://www.ku.ac.th/en", false, 56.0],
  ["cmu-th", "치앙마이 대학교", "Chiang Mai University", "CMU Thailand", "Thailand", "TH", "ASIA", "Chiang Mai", 18.7961, 98.9537, "#662D91", "https://www.cmu.ac.th/en", true, 57.0],
  ["unair-id", "아이랑가 대학교", "Universitas Airlangga", "UNAIR", "Indonesia", "ID", "ASIA", "Surabaya", -7.2683, 112.7844, "#003B71", "https://www.unair.ac.id/en", true, 58.0],
  ["ipb-id", "보고르 농업대학교 (IPB)", "IPB University", "IPB", "Indonesia", "ID", "ASIA", "Bogor", -6.5540, 106.7235, "#004A8F", "https://ipb.ac.id", false, 57.0],
  ["binus-id", "비누스 대학교", "Bina Nusantara University", "BINUS", "Indonesia", "ID", "ASIA", "Jakarta", -6.2019, 106.7822, "#007BC0", "https://binus.ac.id", false, 55.0],
  ["ateneo-ph", "아테네오 데 마닐라 대학교", "Ateneo de Manila University", "Ateneo", "Philippines", "PH", "ASIA", "Quezon City", 14.6398, 121.0785, "#0038A8", "https://www.ateneo.edu", true, 63.0],
  ["dlsu-ph", "데 라 살 대학교", "De La Salle University", "DLSU", "Philippines", "PH", "ASIA", "Manila", 14.5648, 120.9932, "#00693E", "https://www.dlsu.edu.ph", false, 60.0],
  ["ust-ph", "산토토마스 대학교", "University of Santo Tomas", "UST Manila", "Philippines", "PH", "ASIA", "Manila", 14.6097, 120.9896, "#FDB913", "https://www.ust.edu.ph", true, 58.0],
  ["hust-vn", "하노이 과학기술대학교 (HUST)", "Hanoi University of Science and Technology", "HUST VN", "Vietnam", "VN", "ASIA", "Hanoi", 21.0045, 105.8431, "#C8102E", "https://en.hust.edu.vn", false, 61.0],
  ["vinuni-vn", "빈 대학교 (VinUniversity)", "VinUniversity", "VinUni", "Vietnam", "VN", "ASIA", "Hanoi", 20.9890, 105.9460, "#2E3192", "https://vinuni.edu.vn", true, 62.0],
  // NEW Asian Countries (+12 new countries!)
  ["lums-pk", "라호르 경영과학대학교 (LUMS)", "Lahore University of Management Sciences", "LUMS", "Pakistan", "PK", "ASIA", "Lahore", 31.4700, 74.4095, "#002B5C", "https://lums.edu.pk", false, 68.0],
  ["nust-pk", "파키스탄 국립과학기술대학교 (NUST)", "National University of Sciences and Technology", "NUST PK", "Pakistan", "PK", "ASIA", "Islamabad", 33.6425, 72.9905, "#004A8F", "https://nust.edu.pk", false, 65.0],
  ["iba-pk", "카라치 경영대학원 (IBA)", "Institute of Business Administration Karachi", "IBA Karachi", "Pakistan", "PK", "ASIA", "Karachi", 24.9403, 67.1144, "#8C1D40", "https://www.iba.edu.pk", false, 62.0],
  ["qau-pk", "콰이드-이-아잠 대학교", "Quaid-i-Azam University", "QAU", "Pakistan", "PK", "ASIA", "Islamabad", 33.7473, 73.1370, "#00693E", "https://qau.edu.pk", false, 60.0],
  ["buet-bd", "방글라데시 공과대학교 (BUET)", "Bangladesh University of Engineering and Technology", "BUET", "Bangladesh", "BD", "ASIA", "Dhaka", 23.7266, 90.3927, "#8C1D40", "https://www.buet.ac.bd", false, 72.0],
  ["du-bd", "다카 대학교", "University of Dhaka", "Univ of Dhaka", "Bangladesh", "BD", "ASIA", "Dhaka", 23.7340, 90.3928, "#003B71", "https://www.du.ac.bd", true, 65.0],
  ["brac-bd", "브락 대학교 (BRAC)", "BRAC University", "BRACU", "Bangladesh", "BD", "ASIA", "Dhaka", 23.7731, 90.4247, "#004A8F", "https://www.bracu.ac.bd", false, 57.0],
  ["colombo-lk", "콜롬보 대학교", "University of Colombo", "UOC Sri Lanka", "Sri Lanka", "LK", "ASIA", "Colombo", 6.9000, 79.8588, "#5C2D91", "https://cmb.ac.lk", true, 62.0],
  ["moratuwa-lk", "모라투와 대학교", "University of Moratuwa", "UOM Sri Lanka", "Sri Lanka", "LK", "ASIA", "Moratuwa", 6.7951, 79.9009, "#8C1D40", "https://uom.lk", false, 64.0],
  ["tribhuvan-np", "트리부반 대학교", "Tribhuvan University", "Tribhuvan", "Nepal", "NP", "ASIA", "Kirtipur, Kathmandu", 27.6815, 85.2882, "#003B71", "https://tribhuvan-university.edu.np", true, 58.0],
  ["nu-kz", "나자르바예프 대학교", "Nazarbayev University", "Nazarbayev", "Kazakhstan", "KZ", "ASIA", "Astana", 51.0906, 71.3984, "#FDB913", "https://nu.edu.kz", true, 68.0],
  ["kaznu-kz", "알파라비 카자흐 국립대학교", "Al-Farabi Kazakh National University", "KazNU", "Kazakhstan", "KZ", "ASIA", "Almaty", 43.2248, 76.9234, "#004B87", "https://www.kaznu.kz/en", true, 60.0],
  ["nuuz-uz", "우즈베키스탄 국립대학교", "National University of Uzbekistan", "NUUz", "Uzbekistan", "UZ", "ASIA", "Tashkent", 41.3512, 69.2055, "#003B71", "https://nuu.uz/en", false, 56.0],
  ["num-mn", "몽골 국립대학교", "National University of Mongolia", "NUM", "Mongolia", "MN", "ASIA", "Ulaanbaatar", 47.9231, 106.9203, "#004A8F", "https://www.num.edu.mn/en", false, 58.0],
  ["rupp-kh", "프놈펜 왕립대학교", "Royal University of Phnom Penh", "RUPP", "Cambodia", "KH", "ASIA", "Phnom Penh", 11.5683, 104.8907, "#8C1D40", "https://www.rupp.edu.kh", false, 55.0],
  ["nuol-la", "라오스 국립대학교", "National University of Laos", "NUOL", "Laos", "LA", "ASIA", "Vientiane", 18.0369, 102.6377, "#003B71", "https://www.nuol.edu.la", false, 53.0],
  ["uy-mm", "양곤 대학교", "University of Yangon", "Yangon", "Myanmar", "MM", "ASIA", "Yangon", 16.8331, 96.1362, "#8C1D40", "https://www.uy.edu.mm", false, 54.0],
  ["ubd-bn", "브루나이 다루살람 대학교", "Universiti Brunei Darussalam", "UBD", "Brunei", "BN", "ASIA", "Bandar Seri Begawan", 4.9746, 114.8950, "#004B87", "https://ubd.edu.bn", true, 60.0],
  ["auca-kg", "중앙아시아 아메리칸 대학교", "American University of Central Asia", "AUCA", "Kyrgyzstan", "KG", "ASIA", "Bishkek", 42.8112, 74.6275, "#003B71", "https://auca.kg", false, 58.0],

  // ==================== 🌎 LATIN AMERICA & CARIBBEAN (+25 across existing & 11 NEW countries!) ====================
  ["ufrgs", "히우그란지두술 연방대학교", "Federal University of Rio Grande do Sul", "UFRGS", "Brazil", "BR", "LATAM", "Porto Alegre", -30.0331, -51.2194, "#C8102E", "https://www.ufrgs.br/english", true, 63.0],
  ["unb-br", "브라질리아 대학교", "University of Brasília", "UnB", "Brazil", "BR", "LATAM", "Brasília", -15.7634, -47.8706, "#003B71", "https://www.unb.br", true, 61.0],
  ["ita-br", "브라질 항공공과대학교 (ITA)", "Aeronautics Institute of Technology", "ITA Brazil", "Brazil", "BR", "LATAM", "São José dos Campos", -23.2094, -45.8753, "#003875", "https://www.ita.br", false, 82.0],
  ["udeg-mx", "과달라하라 대학교", "University of Guadalajara", "UdeG", "Mexico", "MX", "LATAM", "Guadalajara", 20.6754, -103.3589, "#003B71", "https://www.udg.mx/en", true, 58.0],
  ["uanl-mx", "누에보레온 자치대학교", "Autonomous University of Nuevo León", "UANL", "Mexico", "MX", "LATAM", "Monterrey", 25.7267, -100.3133, "#FDB913", "https://www.uanl.mx/en", true, 57.0],
  ["usm-cl", "페데리코 산타마리아 공과대학교", "Universidad Técnica Federico Santa María", "USM Chile", "Chile", "CL", "LATAM", "Valparaíso", -33.0347, -71.5955, "#004B87", "https://usm.cl", false, 62.0],
  ["uai-cl", "아돌포 이바녜스 대학교", "Universidad Adolfo Ibáñez", "UAI", "Chile", "CL", "LATAM", "Santiago", -33.4856, -70.5177, "#003B71", "https://www.uai.cl", false, 59.0],
  ["itba-ar", "부에노스아이레스 공과대학 (ITBA)", "Instituto Tecnológico de Buenos Aires", "ITBA", "Argentina", "AR", "LATAM", "Buenos Aires", -34.6029, -58.3679, "#004A8F", "https://www.itba.edu.ar", false, 66.0],
  ["unc-ar", "코르도바 국립대학교", "National University of Córdoba", "UNC Argentina", "Argentina", "AR", "LATAM", "Córdoba", -31.4383, -64.1887, "#003B71", "https://www.unc.edu.ar", true, 60.0],
  ["udea-co", "안티오키아 대학교", "University of Antioquia", "UdeA", "Colombia", "CO", "LATAM", "Medellín", 6.2673, -75.5687, "#00693E", "https://www.udea.edu.co", true, 61.0],
  ["unmsm-pe", "산마르코스 국립대학교", "National University of San Marcos", "UNMSM", "Peru", "PE", "LATAM", "Lima", -12.0560, -77.0844, "#8C1D40", "https://www.unmsm.edu.pe", true, 62.0],
  ["upch-pe", "카예타노 에레디아 대학교", "Cayetano Heredia University", "UPCH", "Peru", "PE", "LATAM", "Lima", -12.0235, -77.0564, "#8C1D40", "https://www.cayetano.edu.pe", true, 65.0],
  // NEW LATAM & Caribbean Countries (+11 new countries!)
  ["usfq-ec", "키토 산프란시스코 대학교", "Universidad San Francisco de Quito", "USFQ", "Ecuador", "EC", "LATAM", "Quito", -0.1972, -78.4357, "#A6192E", "https://www.usfq.edu.ec/en", true, 62.0],
  ["epn-ec", "에콰도르 국립 폴리테크닉 대학교", "Escuela Politécnica Nacional", "EPN", "Ecuador", "EC", "LATAM", "Quito", -0.2104, -78.4886, "#003B71", "https://www.epn.edu.ec", false, 59.0],
  ["utp-pa", "파나마 공과대학교", "Technological University of Panama", "UTP Panama", "Panama", "PA", "LATAM", "Panama City", 9.0238, -79.5316, "#5C2D91", "https://utp.ac.pa", false, 58.0],
  ["usb-ve", "시몬 볼리바르 대학교", "Simón Bolívar University", "USB Venezuela", "Venezuela", "VE", "LATAM", "Caracas", 10.4098, -66.8832, "#003B71", "https://www.usb.ve", false, 60.0],
  ["pucmm-do", "마드레 이 마에스트라 가톨릭 대학교", "Pontificia Universidad Católica Madre y Maestra", "PUCMM", "Dominican Republic", "DO", "LATAM", "Santiago", 19.4426, -70.6838, "#004B87", "https://www.pucmm.edu.do", true, 57.0],
  ["uh-cu", "아바나 대학교", "University of Havana", "UH Cuba", "Cuba", "CU", "LATAM", "Havana", 23.1367, -82.3822, "#8C1D40", "https://www.uh.cu", false, 60.0],
  ["usac-gt", "산카를로스 과테말라 대학교", "University of San Carlos of Guatemala", "USAC", "Guatemala", "GT", "LATAM", "Guatemala City", 14.5831, -90.5529, "#003875", "https://www.usac.edu.gt", true, 56.0],
  ["una-py", "아순시온 국립대학교", "National University of Asunción", "UNA Paraguay", "Paraguay", "PY", "LATAM", "San Lorenzo", -25.3358, -57.5205, "#003B71", "https://www.una.py", true, 56.0],
  ["umsa-bo", "산안드레스 대학교 (UMSA)", "Higher University of San Andrés", "UMSA", "Bolivia", "BO", "LATAM", "La Paz", -16.5047, -68.1299, "#003366", "https://www.umsa.bo", true, 56.0],
  ["upr-pr", "푸에르토리코 대학교 리오피에드라스", "University of Puerto Rico, Río Piedras", "UPR", "Puerto Rico", "PR", "LATAM", "San Juan", 18.4048, -66.0488, "#C8102E", "https://www.uprrp.edu", false, 59.0],
  ["uwi-jm", "서인도제도 대학교 (모나)", "University of the West Indies, Mona", "UWI Mona", "Jamaica", "JM", "LATAM", "Kingston", 18.0059, -76.7495, "#8C1D40", "https://www.mona.uwi.edu", true, 58.0],
  ["uwi-tt", "서인도제도 대학교 (세인트어거스틴)", "University of the West Indies, St. Augustine", "UWI TT", "Trinidad and Tobago", "TT", "LATAM", "St. Augustine", 10.6426, -61.4000, "#003B71", "https://sta.uwi.edu", true, 57.0],

  // ==================== 🌍 MIDDLE EAST & AFRICA (+42 across existing & 23 NEW countries!) ====================
  // Existing MEA countries deepened (+12)
  ["weizmann", "바이츠만 과학연구소", "Weizmann Institute of Science", "Weizmann", "Israel", "IL", "MEA", "Rehovot", 31.9073, 34.8091, "#003B71", "https://www.weizmann.ac.il", false, 78.0],
  ["bgu-il", "벤구리온 대학교", "Ben-Gurion University of the Negev", "BGU", "Israel", "IL", "MEA", "Beersheba", 31.2622, 34.8015, "#F58220", "https://in.bgu.ac.il/en", true, 63.0],
  ["aus-ae", "샤르자 아메리칸 대학교", "American University of Sharjah", "AUS", "United Arab Emirates", "AE", "MEA", "Sharjah", 25.3118, 55.4902, "#8C1D40", "https://www.aus.edu", false, 62.0],
  ["kau-sa", "킹 압둘아지즈 대학교", "King Abdulaziz University", "KAU", "Saudi Arabia", "SA", "MEA", "Jeddah", 21.4959, 39.2450, "#00693E", "https://www.kau.edu.sa", true, 64.0],
  ["bogazici", "보아지치 대학교", "Boğaziçi University", "Boğaziçi", "Turkey", "TR", "MEA", "Istanbul", 41.0846, 29.0510, "#003B71", "https://bogazici.edu.tr/en", false, 72.0],
  ["itu-tr", "이스탄불 공과대학교 (İTÜ)", "Istanbul Technical University", "ITU Turkey", "Turkey", "TR", "MEA", "Istanbul", 41.1055, 29.0253, "#003875", "https://www.itu.edu.tr/en", false, 68.0],
  ["sabanci", "사반지 대학교", "Sabancı University", "Sabancı", "Turkey", "TR", "MEA", "Istanbul", 40.8923, 29.3788, "#004B87", "https://www.sabanciuniv.edu/en", false, 66.0],
  ["bilkent", "빌켄트 대학교", "Bilkent University", "Bilkent", "Turkey", "TR", "MEA", "Ankara", 39.8680, 32.7489, "#003366", "https://w3.bilkent.edu.tr/bilkent", false, 67.0],
  ["auc-eg", "카이로 아메리칸 대학교 (AUC)", "The American University in Cairo", "AUC", "Egypt", "EG", "MEA", "Cairo", 30.0191, 31.4997, "#002B5C", "https://www.aucegypt.edu", false, 65.0],
  ["ain-shams", "아인 샴스 대학교", "Ain Shams University", "Ain Shams", "Egypt", "EG", "MEA", "Cairo", 30.0766, 31.2856, "#004A8F", "https://www.asu.edu.eg", true, 57.0],
  ["up-za", "프리토리아 대학교", "University of Pretoria", "UP South Africa", "South Africa", "ZA", "MEA", "Pretoria", -25.7545, 28.2314, "#003B71", "https://www.up.ac.za", true, 63.0],
  ["uj-za", "요하네스버그 대학교", "University of Johannesburg", "UJ", "South Africa", "ZA", "MEA", "Johannesburg", -26.1835, 27.9990, "#F47321", "https://www.uj.ac.za", false, 59.0],
  // NEW Middle East & North Africa Countries (+10 new countries!)
  ["aub-lb", "베이루트 아메리칸 대학교 (AUB)", "American University of Beirut", "AUB", "Lebanon", "LB", "MEA", "Beirut", 33.9006, 35.4819, "#840132", "https://www.aub.edu.lb", true, 68.0],
  ["lau-lb", "레바논 아메리칸 대학교", "Lebanese American University", "LAU", "Lebanon", "LB", "MEA", "Beirut", 33.8919, 35.4783, "#00693E", "https://www.lau.edu.lb", true, 61.0],
  ["ju-jo", "요르단 대학교", "University of Jordan", "UJ Jordan", "Jordan", "JO", "MEA", "Amman", 32.0160, 35.8732, "#00693E", "https://www.ju.edu.jo", true, 60.0],
  ["just-jo", "요르단 과학기술대학교", "Jordan University of Science and Technology", "JUST", "Jordan", "JO", "MEA", "Irbid", 32.4950, 35.9912, "#003B71", "https://www.just.edu.jo", true, 61.0],
  ["squ-om", "술탄 카부스 대학교", "Sultan Qaboos University", "SQU", "Oman", "OM", "MEA", "Muscat", 23.5916, 58.1704, "#003B71", "https://www.squ.edu.om", true, 61.0],
  ["ku-kw", "쿠웨이트 대학교", "Kuwait University", "KU Kuwait", "Kuwait", "KW", "MEA", "Kuwait City", 29.2669, 47.9261, "#004A8F", "https://www.ku.edu.kw", true, 59.0],
  ["uob-bh", "바레인 대학교", "University of Bahrain", "UOB", "Bahrain", "BH", "MEA", "Sakhir", 26.0491, 50.5105, "#C8102E", "https://www.uob.edu.bh", false, 57.0],
  ["um6p-ma", "모하메드 6세 폴리테크닉 대학교", "Mohammed VI Polytechnic University", "UM6P", "Morocco", "MA", "MEA", "Ben Guerir", 32.2194, -7.9371, "#D64526", "https://um6p.ma", true, 65.0],
  ["aui-ma", "알 아카와인 대학교", "Al Akhawayn University", "AUI", "Morocco", "MA", "MEA", "Ifrane", 33.5394, -5.1066, "#00693E", "https://aui.ma", false, 60.0],
  ["utm-tn", "튀니스 엘마나르 대학교", "University of Tunis El Manar", "UTM Tunisia", "Tunisia", "TN", "MEA", "Tunis", 36.8318, 10.1476, "#003B71", "https://www.utm.rnu.tn", true, 58.0],
  ["usthb-dz", "우아리 부메디엔 과학기술대학교", "University of Science and Technology Houari Boumediene", "USTHB", "Algeria", "DZ", "MEA", "Algiers", 36.7124, 3.1806, "#004A8F", "https://www.usthb.dz", false, 57.0],
  ["sharif-ir", "샤리프 공과대학교", "Sharif University of Technology", "Sharif", "Iran", "IR", "MEA", "Tehran", 35.7022, 51.3516, "#003B71", "https://en.sharif.ir", false, 76.0],
  ["ut-ir", "테헤란 대학교", "University of Tehran", "UT Iran", "Iran", "IR", "MEA", "Tehran", 35.7026, 51.3956, "#004B87", "https://ut.ac.ir/en", true, 68.0],
  ["uobaghdad-iq", "바그다드 대학교", "University of Baghdad", "Baghdad", "Iraq", "IQ", "MEA", "Baghdad", 33.2725, 44.3778, "#00693E", "https://en.uobaghdad.edu.iq", true, 56.0],
  // NEW Sub-Saharan Africa Countries (+13 new countries!)
  ["uon-ke", "나이로비 대학교", "University of Nairobi", "UoN Kenya", "Kenya", "KE", "MEA", "Nairobi", -1.2797, 36.8169, "#003B71", "https://www.uonbi.ac.ke", true, 61.0],
  ["strathmore-ke", "스트래스모어 대학교", "Strathmore University", "Strathmore", "Kenya", "KE", "MEA", "Nairobi", -1.3090, 36.8126, "#002B5C", "https://strathmore.edu", false, 60.0],
  ["ui-ng", "이바단 대학교", "University of Ibadan", "UI Nigeria", "Nigeria", "NG", "MEA", "Ibadan", 7.4443, 3.8995, "#003B71", "https://www.ui.edu.ng", true, 62.0],
  ["unilag-ng", "라고스 대학교", "University of Lagos", "UNILAG", "Nigeria", "NG", "MEA", "Lagos", 6.5158, 3.3898, "#8C1D40", "https://unilag.edu.ng", true, 61.0],
  ["covenant-ng", "커버넌트 대학교", "Covenant University", "Covenant", "Nigeria", "NG", "MEA", "Ota", 6.6718, 3.1581, "#5C2D91", "https://covenantuniversity.edu.ng", false, 60.0],
  ["ug-gh", "가나 대학교", "University of Ghana", "UG Ghana", "Ghana", "GH", "MEA", "Accra", 5.6506, -0.1870, "#003B71", "https://www.ug.edu.gh", true, 61.0],
  ["ashesi-gh", "아셰시 대학교", "Ashesi University", "Ashesi", "Ghana", "GH", "MEA", "Berekuso", 5.7597, -0.2199, "#9E1B32", "https://www.ashesi.edu.gh", false, 64.0],
  ["aau-et", "아디스아바바 대학교", "Addis Ababa University", "AAU Ethiopia", "Ethiopia", "ET", "MEA", "Addis Ababa", 9.0468, 38.7606, "#004B87", "https://www.aau.edu.et", true, 59.0],
  ["makerere-ug", "마케레레 대학교", "Makerere University", "Makerere", "Uganda", "UG", "MEA", "Kampala", 0.3350, 32.5676, "#00693E", "https://www.mak.ac.ug", true, 61.0],
  ["udsm-tz", "다르에스살람 대학교", "University of Dar es Salaam", "UDSM", "Tanzania", "TZ", "MEA", "Dar es Salaam", -6.7793, 39.2028, "#004A8F", "https://www.udsm.ac.tz", true, 58.0],
  ["ur-rw", "르완다 대학교", "University of Rwanda", "UR Rwanda", "Rwanda", "RW", "MEA", "Kigali", -1.9585, 30.0640, "#005BAC", "https://ur.ac.rw", true, 58.0],
  ["ucad-sn", "셰이크 안타 디오프 대학교", "Cheikh Anta Diop University", "UCAD", "Senegal", "SN", "MEA", "Dakar", 14.6914, -17.4628, "#00693E", "https://www.ucad.sn", true, 57.0],
  ["ub-bw", "보츠와나 대학교", "University of Botswana", "UB Botswana", "Botswana", "BW", "MEA", "Gaborone", -24.6615, 25.9329, "#003B71", "https://www.ub.bw", true, 57.0],
  ["unam-na", "나미비아 대학교", "University of Namibia", "UNAM Namibia", "Namibia", "NA", "MEA", "Windhoek", -22.6122, 17.0583, "#8C1D40", "https://www.unam.edu.na", true, 55.0],
  ["uom-mu", "모리셔스 대학교", "University of Mauritius", "UoM Mauritius", "Mauritius", "MU", "MEA", "Réduit", -20.2336, 57.4978, "#003875", "https://www.uom.ac.mu", true, 56.0],
  ["uz-zw", "짐바브웨 대학교", "University of Zimbabwe", "UZ Zimbabwe", "Zimbabwe", "ZW", "MEA", "Harare", -17.7840, 31.0530, "#003B71", "https://www.uz.ac.zw", true, 56.0],
  ["uy1-cm", "야운데 제1대학교", "University of Yaoundé I", "UY1", "Cameroon", "CM", "MEA", "Yaoundé", 3.8588, 11.4997, "#00693E", "https://www.uy1.uninet.cm", true, 54.0],
];

function buildDefaultMajors(hasMedical: boolean): UniversityMajor[] {
  const majors: UniversityMajor[] = [
    { name: "컴퓨터공학", nameEn: "Computer Science", track: "stem" },
    { name: "전기전자공학", nameEn: "Electrical Engineering", track: "stem" },
    { name: "경영학", nameEn: "Business & Management", track: "business" },
    { name: "경제학", nameEn: "Economics", track: "business" },
    { name: "수학·데이터사이언스", nameEn: "Mathematics & Data Science", track: "stem" },
    { name: "국제관계학", nameEn: "International Relations", track: "humanities" },
  ];
  if (hasMedical) {
    majors.unshift({ name: "의학", nameEn: "Medicine", track: "medical" });
  }
  return majors;
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function toUniversityProfile(seed: SeedUni): UniversityProfile {
  const [
    slug,
    ko,
    en,
    shortName,
    country,
    countryCode,
    region,
    city,
    lat,
    lng,
    color,
    website,
    hasMedical,
    yieldRate,
  ] = seed;

  const host = getDomain(website);
  const logoUrl = host
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
    : undefined;

  return {
    slug,
    name: { ko, en, zh: en, ja: en },
    shortName,
    country,
    countryCode,
    region,
    city,
    lat,
    lng,
    color,
    type: region === "KR" ? "사립" : "해외",
    website,
    hasMedical,
    majors: buildDefaultMajors(hasMedical),
    yieldRate,
    members: Math.round(120 + yieldRate * 4.5),
    logoUrl,
    coverGradient: `linear-gradient(135deg, ${color} 0%, #0F172A 100%)`,
    description: {
      ko: `${city}, ${country}에 위치한 ${en}(${ko})의 동시합격 비교 통계, 입시 정보 및 글로벌 학생 라운지입니다.`,
      en: `Cross-admit enrollment comparison, admissions overview, and student lounge for ${en} in ${city}, ${country}.`,
      zh: `位于 ${city}, ${country} 的 ${en} 双录取对比统计、招生信息与学生交流社区。`,
      ja: `${city}, ${country}にある${en}のW合格進学比較、入試情報および学生ラウンジ。`,
    },
    notices: [
      {
        id: `${slug}-n1`,
        dday: "2026/27",
        urgent: false,
        tag: "Admissions",
        source: `${shortName} Admissions`,
        sourceUrl: website,
        date: "2026-09",
        title: {
          ko: `${en} 2026–2027 학부·대학원 국제전형 모집요강 안내`,
          en: `${en} 2026–2027 Undergraduate & Graduate International Admissions`,
          zh: `${en} 2026–2027 本科及研究生国际招生简章`,
          ja: `${en} 2026–2027 学部・大学院 国際入試案内`,
        },
        summary: {
          ko: `공식 입학처 웹사이트에서 지원 일정, 어학 요건 및 장학금 정보를 확인하세요.`,
          en: `Check application deadlines, language requirements, and scholarships on the official admissions portal.`,
          zh: `请在官方招生网站查看申请截止日期、语言要求和奖学金信息。`,
          ja: `公式入試サイトで出願日程・語学要件・奨学金情報をご確認ください。`,
        },
      },
    ],
    news: [
      {
        id: `${slug}-nw1`,
        source: `${shortName} Official`,
        sourceUrl: website,
        date: "2026",
        tag: "Campus",
        title: {
          ko: `${en} 공식 입학·캠퍼스 포털 바로가기`,
          en: `Explore ${en} official programs and research news`,
          zh: `访问 ${en} 官方网站了解最新资讯`,
          ja: `${en} 公式ポータルで最新情報をチェック`,
        },
      },
    ],
    gallery: [
      {
        id: `${slug}-g1`,
        title: `${en} Main Campus (${city})`,
        author: "CrossAdmit Global",
        fallbackGradient: `linear-gradient(135deg, ${color} 0%, #1E293B 100%)`,
        icon: "🏛️",
        likes: 12,
        createdAt: "2026",
      },
    ],
    youtube: [
      {
        id: `${slug}-yt1`,
        title: `${en} Campus Tour & Student Life`,
        channel: `${shortName} Campus`,
        duration: "Campus Tour",
        views: "YouTube",
        tag: "Tour",
        searchQuery: `${en} campus tour student life`,
        bg: color,
      },
    ],
    freePosts: [
      {
        id: `${slug}-f1`,
        user: "global_guide",
        badge: "Guide",
        title: `${en} 지원자·합격자 자유 소통 스레드 (${city}, ${country})`,
        tag: "자유",
        likes: 5,
        comments: 0,
        createdAt: "2026",
      },
    ],
    lifeQA: [
      {
        id: `${slug}-qa1`,
        q: `${en} 국제학생 기숙사 및 생활비는 어느 정도인가요?`,
        a: `${city} 현지 캠퍼스 기숙사 및 공식 국제학생처(International Office) 가이드를 참고하고, 재학생 후기를 함께 남겨보세요.`,
        tag: "생활·기숙사",
        user: "mentor",
        likes: 4,
        createdAt: "2026",
      },
    ],
    careerPosts: [
      {
        id: `${slug}-c1`,
        user: "alumni_desk",
        badge: "Career",
        title: `${en} 졸업 후 진로·취업·대학원 진학 정보 공유`,
        tag: "커리어",
        likes: 3,
        comments: 0,
        createdAt: "2026",
      },
    ],
  };
}

function main() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const existing: UniversityProfile[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));

  // Normalize any legacy "UK" countryCode to ISO-2 "GB" for clean country counts
  let normalizedCodes = 0;
  for (const u of existing) {
    if (u.countryCode === "UK") {
      u.countryCode = "GB";
      normalizedCodes++;
    }
  }

  const existingSlugs = new Set(existing.map((u) => u.slug.toLowerCase()));
  const existingEn = new Set(existing.map((u) => u.name.en.toLowerCase()));

  let added = 0;
  const addedByRegion: Record<string, number> = {};

  for (const seed of WAVE2_EXPANSION) {
    const slug = seed[0].toLowerCase();
    const en = seed[2].toLowerCase();
    if (existingSlugs.has(slug) || existingEn.has(en)) {
      continue;
    }
    const profile = toUniversityProfile(seed);
    existing.push(profile);
    existingSlugs.add(slug);
    existingEn.add(en);
    added++;
    addedByRegion[profile.region] = (addedByRegion[profile.region] || 0) + 1;
  }

  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), "utf-8");

  const finalByRegion: Record<string, number> = {};
  const countryCodes = new Set<string>();
  for (const u of existing) {
    finalByRegion[u.region] = (finalByRegion[u.region] || 0) + 1;
    countryCodes.add(u.countryCode);
  }

  console.log(
    JSON.stringify(
      {
        added,
        normalizedCodes,
        addedByRegion,
        totalUniversities: existing.length,
        totalCountries: countryCodes.size,
        finalByRegion,
        sizeKB: Math.round(fs.statSync(filePath).size / 1024),
      },
      null,
      2
    )
  );
}

main();
