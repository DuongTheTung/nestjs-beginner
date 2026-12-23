import * as fs from 'fs';
import * as path from 'path';
import mongoose from 'mongoose';

export interface SampleCompanyLogoSpec {
  file: string;
  c1: string;
  c2: string;
  text: string;
  sub: string;
  shape: 'stripes' | 'hex' | 'ring' | 'diamond' | 'nodes' | 'bubbles';
}

export const COMPANY_LOGO_SPECS: SampleCompanyLogoSpec[] = [
  { file: 'fpt-software.svg', c1: '#F36F21', c2: '#0066B3', text: 'FPT', sub: 'SOFTWARE', shape: 'stripes' },
  { file: 'vng-corporation.svg', c1: '#F05A22', c2: '#FF8C42', text: 'VNG', sub: 'CORP', shape: 'hex' },
  { file: 'viettel-solutions.svg', c1: '#EE0033', c2: '#B80026', text: 'VTS', sub: 'VIETTEL', shape: 'ring' },
  { file: 'shopee-vietnam.svg', c1: '#EE4D2D', c2: '#FF7337', text: 'S', sub: 'SHOPEE', shape: 'bubbles' },
  { file: 'grab-vietnam.svg', c1: '#00B14F', c2: '#008A3E', text: 'Grab', sub: 'TECH', shape: 'stripes' },
  { file: 'momo.svg', c1: '#A50064', c2: '#D82D8B', text: 'mo', sub: 'mo', shape: 'bubbles' },
  { file: 'tiki.svg', c1: '#1A94FF', c2: '#0B74E5', text: 'TIKI', sub: 'VN', shape: 'hex' },
  { file: 'vnpay.svg', c1: '#005BAA', c2: '#ED1C24', text: 'VN', sub: 'PAY', shape: 'stripes' },
  { file: 'techcombank.svg', c1: '#E31837', c2: '#1C1C1C', text: 'TCB', sub: 'DIGITAL', shape: 'diamond' },
  { file: 'kms-technology.svg', c1: '#0072BC', c2: '#00AEEF', text: 'KMS', sub: 'TECH', shape: 'nodes' },
  { file: 'nashtech.svg', c1: '#D91A2A', c2: '#8B0015', text: 'NASH', sub: 'TECH', shape: 'stripes' },
  { file: 'bosch-vietnam.svg', c1: '#E20015', c2: '#005691', text: 'BOSCH', sub: 'BGSW', shape: 'ring' },
  { file: 'nab-vietnam.svg', c1: '#C8102E', c2: '#111111', text: 'NAB', sub: 'INNOVATION', shape: 'diamond' },
  { file: 'cmc-global.svg', c1: '#009FE3', c2: '#0054A6', text: 'CMC', sub: 'GLOBAL', shape: 'hex' },
  { file: 'zalopay.svg', c1: '#0068FF', c2: '#00B2FF', text: 'Zalo', sub: 'PAY', shape: 'bubbles' },
  { file: 'base-vn.svg', c1: '#2667FF', c2: '#1B49B8', text: 'base', sub: '.vn', shape: 'nodes' },
  { file: 'coccoc.svg', c1: '#4CAF50', c2: '#2E7D32', text: 'CC', sub: 'CỐC CỐC', shape: 'ring' },
  { file: 'got-it.svg', c1: '#FF5A5F', c2: '#FF8A65', text: 'GotIt', sub: 'AI', shape: 'nodes' },
  { file: 'sun-asterisk.svg', c1: '#C01111', c2: '#E53935', text: 'Sun*', sub: 'INC.', shape: 'diamond' },
  { file: 'axon-active.svg', c1: '#00A8E8', c2: '#003459', text: 'AXON', sub: 'ACTIVE', shape: 'hex' },
];

export function generateCompanyLogos(targetDir?: string): number {
  const dir = targetDir ?? path.join(process.cwd(), 'public', 'images', 'company');
  fs.mkdirSync(dir, { recursive: true });

  for (const l of COMPANY_LOGO_SPECS) {
    let decor = '';
    if (l.shape === 'ring') {
      decor = '<circle cx="100" cy="100" r="78" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="6"/>';
    } else if (l.shape === 'hex') {
      decor = '<polygon points="100,18 172,58 172,142 100,182 28,142 28,58" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="5"/>';
    } else if (l.shape === 'diamond') {
      decor = '<rect x="48" y="48" width="104" height="104" rx="14" transform="rotate(45 100 100)" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="5"/>';
    } else if (l.shape === 'stripes') {
      decor = '<path d="M0 155 L200 115 L200 200 L0 200 Z" fill="rgba(255,255,255,0.12)"/>';
    } else if (l.shape === 'nodes') {
      decor =
        '<circle cx="36" cy="40" r="7" fill="rgba(255,255,255,0.25)"/>' +
        '<circle cx="166" cy="46" r="5" fill="rgba(255,255,255,0.25)"/>' +
        '<circle cx="160" cy="160" r="8" fill="rgba(255,255,255,0.2)"/>' +
        '<line x1="36" y1="40" x2="166" y2="46" stroke="rgba(255,255,255,0.16)" stroke-width="2"/>';
    } else {
      decor =
        '<circle cx="165" cy="35" r="42" fill="rgba(255,255,255,0.12)"/>' +
        '<circle cx="30" cy="175" r="36" fill="rgba(255,255,255,0.1)"/>';
    }

    const fontSize = l.text.length >= 5 ? 40 : l.text.length === 4 ? 46 : l.text.length === 1 ? 76 : 54;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${l.c1}"/>
      <stop offset="100%" stop-color="${l.c2}"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" rx="36" fill="url(#g)"/>
  ${decor}
  <text x="100" y="108" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="${fontSize}" fill="#FFFFFF" letter-spacing="1">${l.text}</text>
  <text x="100" y="146" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="600" font-size="17" fill="rgba(255,255,255,0.88)" letter-spacing="3">${l.sub}</text>
</svg>
`;
    fs.writeFileSync(path.join(dir, l.file), svg, 'utf8');
  }

  return COMPANY_LOGO_SPECS.length;
}

export const COMPANY_IDS = {
  fpt: new mongoose.Types.ObjectId('67a000000000000000000001'),
  vng: new mongoose.Types.ObjectId('67a000000000000000000002'),
  viettel: new mongoose.Types.ObjectId('67a000000000000000000003'),
  shopee: new mongoose.Types.ObjectId('67a000000000000000000004'),
  grab: new mongoose.Types.ObjectId('67a000000000000000000005'),
  momo: new mongoose.Types.ObjectId('67a000000000000000000006'),
  tiki: new mongoose.Types.ObjectId('67a000000000000000000007'),
  vnpay: new mongoose.Types.ObjectId('67a000000000000000000008'),
  techcombank: new mongoose.Types.ObjectId('67a000000000000000000009'),
  kms: new mongoose.Types.ObjectId('67a00000000000000000000a'),
  nashtech: new mongoose.Types.ObjectId('67a00000000000000000000b'),
  bosch: new mongoose.Types.ObjectId('67a00000000000000000000c'),
  nab: new mongoose.Types.ObjectId('67a00000000000000000000d'),
  cmc: new mongoose.Types.ObjectId('67a00000000000000000000e'),
  zalopay: new mongoose.Types.ObjectId('67a00000000000000000000f'),
  base: new mongoose.Types.ObjectId('67a000000000000000000010'),
  coccoc: new mongoose.Types.ObjectId('67a000000000000000000011'),
  gotit: new mongoose.Types.ObjectId('67a000000000000000000012'),
  sun: new mongoose.Types.ObjectId('67a000000000000000000013'),
  axon: new mongoose.Types.ObjectId('67a000000000000000000014'),
};

export const INIT_COMPANIES = [
  {
    _id: COMPANY_IDS.fpt,
    name: 'FPT Software',
    address: 'Tòa nhà FPT Tower, 10 Phạm Văn Bạch, Cầu Giấy, Hà Nội',
    description:
      '<h3>Giới thiệu FPT Software</h3><p>FPT Software là công ty cung cấp dịch vụ công nghệ và chuyển đổi số hàng đầu tại Việt Nam và Đông Nam Á, với hơn 30.000 kỹ sư làm việc tại 30 quốc gia.</p><ul><li>Môi trường làm việc toàn cầu với khách hàng Fortune 500</li><li>Lộ trình đào tạo Cloud, AI, Automotive, SAP bài bản</li><li>Cơ hội onsite tại Nhật Bản, Mỹ, Châu Âu và Singapore</li></ul>',
    logo: 'fpt-software.svg',
  },
  {
    _id: COMPANY_IDS.vng,
    name: 'VNG Corporation',
    address: 'VNG Campus, Z06 Đường 13, Tân Thuận Đông, Quận 7, TP.HCM',
    description:
      '<h3>Giới thiệu VNG Corporation</h3><p>Kỳ lân công nghệ đầu tiên của Việt Nam, xây dựng hệ sinh thái sản phẩm số phục vụ hàng trăm triệu người dùng gồm Zalo, ZingPlay, VNG Cloud và Zalo AI.</p><ul><li>Văn phòng Campus hiện đại bậc nhất tại TP.HCM</li><li>Bài toán hệ thống chịu tải hàng chục triệu người dùng đồng thời</li><li>Chế độ đãi ngộ cạnh tranh, bảo hiểm sức khỏe toàn diện</li></ul>',
    logo: 'vng-corporation.svg',
  },
  {
    _id: COMPANY_IDS.viettel,
    name: 'Viettel Solutions',
    address: 'Số 1 Trần Hữu Dực, Mỹ Đình 2, Nam Từ Liêm, Hà Nội',
    description:
      '<h3>Giới thiệu Viettel Solutions</h3><p>Tổng Công ty Giải pháp Doanh nghiệp Viettel tiên phong kiến tạo xã hội số, phát triển hạ tầng Cloud, Big Data, AI, IoT và an toàn thông tin quy mô quốc gia.</p><ul><li>Tham gia các dự án chuyển đổi số trọng điểm</li><li>Thu nhập hấp dẫn cùng thưởng dự án và lương tháng 13-15</li><li>Hệ sinh thái công nghệ tự chủ chuẩn quốc tế</li></ul>',
    logo: 'viettel-solutions.svg',
  },
  {
    _id: COMPANY_IDS.shopee,
    name: 'Shopee Vietnam',
    address: 'Tầng 17, Saigon Centre Tower 2, 67 Lê Lợi, Quận 1, TP.HCM',
    description:
      '<h3>Giới thiệu Shopee Vietnam</h3><p>Nền tảng thương mại điện tử hàng đầu Đông Nam Á và Đài Loan thuộc tập đoàn Sea. Đội ngũ kỹ sư xây dựng hạ tầng xử lý hàng triệu đơn hàng mỗi ngày.</p><ul><li>Hệ thống Microservices, Go, Python, ReactJS quy mô lớn</li><li>Văn hóa trẻ trung, minh bạch, review lương định kỳ</li><li>Nhiều câu lạc bộ thể thao, pantry miễn phí mỗi ngày</li></ul>',
    logo: 'shopee-vietnam.svg',
  },
  {
    _id: COMPANY_IDS.grab,
    name: 'Grab Vietnam',
    address: 'Tòa nhà Mapletree Business Centre, 1060 Nguyễn Văn Linh, Quận 7, TP.HCM',
    description:
      '<h3>Giới thiệu Grab Vietnam</h3><p>Siêu ứng dụng hàng đầu Đông Nam Á trong lĩnh vực di chuyển, giao đồ ăn và dịch vụ tài chính số. Grab R&D Center tại Việt Nam quy tụ các kỹ sư xuất sắc trong khu vực.</p><ul><li>Làm việc trực tiếp với đội ngũ khu vực Singapore, Malaysia, Indonesia</li><li>Chính sách làm việc linh hoạt Hybrid, hỗ trợ thiết bị MacBook Pro</li><li>Ngân sách học tập và chứng chỉ công nghệ hàng năm</li></ul>',
    logo: 'grab-vietnam.svg',
  },
  {
    _id: COMPANY_IDS.momo,
    name: 'MoMo (M_Service)',
    address: 'Tòa nhà Phú Mỹ Hưng, 8 Hoàng Văn Thái, Quận 7, TP.HCM',
    description:
      '<h3>Giới thiệu MoMo</h3><p>Siêu ứng dụng tài chính số số 1 Việt Nam với hơn 31 triệu người dùng tin tưởng. Tiên phong ứng dụng AI vào thanh toán, tài chính cá nhân và thương mại.</p><ul><li>Trải nghiệm bài toán Fintech tốc độ cao, bảo mật chuẩn PCI-DSS</li><li>Văn hóa đề cao sáng tạo, trao quyền cho kỹ sư trẻ</li><li>Thưởng hiệu suất hấp dẫn, ESOP cho nhân sự chủ chốt</li></ul>',
    logo: 'momo.svg',
  },
  {
    _id: COMPANY_IDS.tiki,
    name: 'Tiki Corporation',
    address: 'Tòa nhà Viettel Complex, 285 Cách Mạng Tháng 8, Quận 10, TP.HCM',
    description:
      '<h3>Giới thiệu Tiki Corporation</h3><p>Nền tảng thương mại điện tử hàng đầu Việt Nam nổi tiếng với dịch vụ giao nhanh TikiNOW 2H và hệ thống logistics thông minh ứng dụng công nghệ cao.</p><ul><li>Tech stack hiện đại: Go, Java, React, Kubernetes, Kafka</li><li>Đội ngũ engineering mạnh về Data & Recommendation System</li><li>Môi trường năng động, khuyến khích chia sẻ kiến thức</li></ul>',
    logo: 'tiki.svg',
  },
  {
    _id: COMPANY_IDS.vnpay,
    name: 'VNPay',
    address: 'Tầng 8, Số 22 Láng Hạ, Đống Đa, Hà Nội',
    description:
      '<h3>Giới thiệu VNPay</h3><p>Công ty Fintech hàng đầu Việt Nam cung cấp hệ sinh thái thanh toán điện tử VNPAY-QR, Mobile Banking cho hơn 40 ngân hàng và hàng trăm nghìn điểm chấp nhận thanh toán.</p><ul><li>Hệ thống tài chính xử lý hàng triệu giao dịch mỗi ngày</li><li>Lương thưởng cạnh tranh, bảo hiểm cao cấp cho gia đình</li><li>Không gian làm việc sáng tạo ngay trung tâm Hà Nội</li></ul>',
    logo: 'vnpay.svg',
  },
  {
    _id: COMPANY_IDS.techcombank,
    name: 'Techcombank Digital',
    address: 'Số 6 Quang Trung, Hoàn Kiếm, Hà Nội',
    description:
      '<h3>Giới thiệu Techcombank Digital</h3><p>Khối Dữ liệu và Công nghệ của Techcombank dẫn đầu chuyển đổi số ngành ngân hàng với kiến trúc Cloud-native trên AWS, dữ liệu thời gian thực và trải nghiệm số vượt trội.</p><ul><li>Đầu tư 500 triệu USD vào công nghệ, Cloud và AI/ML</li><li>Gói thu nhập top đầu thị trường cùng thưởng hiệu quả kinh doanh</li><li>Làm việc cùng các chuyên gia công nghệ hàng đầu thế giới</li></ul>',
    logo: 'techcombank.svg',
  },
  {
    _id: COMPANY_IDS.kms,
    name: 'KMS Technology',
    address: 'Số 2 Tản Viên, Phường 2, Tân Bình, TP.HCM',
    description:
      '<h3>Giới thiệu KMS Technology</h3><p>Công ty phát triển phần mềm và tư vấn công nghệ hàng đầu với trụ sở tại Mỹ và trung tâm phát triển lớn tại TP.HCM và Đà Nẵng. Sở hữu nhiều sản phẩm phần mềm toàn cầu như Katalon, Kobiton.</p><ul><li>Nhiều năm liền đạt Top nơi làm việc tốt nhất ngành IT Việt Nam</li><li>Quy trình Agile chuẩn quốc tế, văn hóa tôn trọng Work-Life Balance</li><li>Chế độ chăm sóc sức khỏe và hoạt động gắn kết phong phú</li></ul>',
    logo: 'kms-technology.svg',
  },
  {
    _id: COMPANY_IDS.nashtech,
    name: 'NashTech Vietnam',
    address: 'Tòa nhà Etown 1, 364 Cộng Hòa, Tân Bình, TP.HCM',
    description:
      '<h3>Giới thiệu NashTech Vietnam</h3><p>Chuyên gia toàn cầu về giải pháp phần mềm, dữ liệu, Cloud và kiểm thử tự động với hơn 2.000 kỹ sư tại TP.HCM, Hà Nội và Đà Nẵng.</p><ul><li>Dự án Enterprise quy mô lớn từ Anh, Mỹ, Úc, Singapore</li><li>Chương trình đào tạo tiếng Anh và kỹ năng lãnh đạo miễn phí</li><li>Chính sách Hybrid linh hoạt, nghỉ phép 15-20 ngày/năm</li></ul>',
    logo: 'nashtech.svg',
  },
  {
    _id: COMPANY_IDS.bosch,
    name: 'Bosch Global Software Vietnam',
    address: 'Tòa nhà Etown 2, 364 Cộng Hòa, Tân Bình, TP.HCM',
    description:
      '<h3>Giới thiệu Bosch Global Software Technologies Vietnam</h3><p>Trung tâm phần mềm lớn nhất Đông Nam Á của tập đoàn Bosch (Đức), phát triển phần mềm nhúng, Automotive, IoT, Cloud và giải pháp doanh nghiệp SAP.</p><ul><li>Quy chuẩn kỹ thuật Đức, môi trường đa văn hóa chuyên nghiệp</li><li>Cơ hội công tác và đào tạo tại Đức, Nhật Bản, Ấn Độ</li><li>Phúc lợi toàn diện, thưởng cuối năm hấp dẫn</li></ul>',
    logo: 'bosch-vietnam.svg',
  },
  {
    _id: COMPANY_IDS.nab,
    name: 'NAB Innovation Centre Vietnam',
    address: 'Tòa nhà Opal Tower, 92 Nguyễn Hữu Cảnh, Bình Thạnh, TP.HCM',
    description:
      '<h3>Giới thiệu NAB Innovation Centre Vietnam</h3><p>Trung tâm công nghệ của Ngân hàng Quốc gia Úc (National Australia Bank) tại Việt Nam, xây dựng nền tảng ngân hàng số hiện đại sử dụng Microservices, AWS và React.</p><ul><li>Văn hóa kỹ thuật Úc cởi mở, không OT, tôn trọng đời sống cá nhân</li><li>Học viện đào tạo Cloud AWS và Engineering chuẩn quốc tế</li><li>Thu nhập và gói phúc lợi thuộc nhóm cao nhất thị trường</li></ul>',
    logo: 'nab-vietnam.svg',
  },
  {
    _id: COMPANY_IDS.cmc,
    name: 'CMC Global',
    address: 'Tòa nhà CMC Tower, 11 Duy Tân, Cầu Giấy, Hà Nội',
    description:
      '<h3>Giới thiệu CMC Global</h3><p>Thành viên Tập đoàn Công nghệ CMC, cung cấp dịch vụ phát triển phần mềm, chuyển đổi Cloud, AI và chuyển đổi số cho khách hàng tại Nhật Bản, Hàn Quốc, APAC và Châu Âu.</p><ul><li>Hơn 3.000 nhân sự tại Hà Nội, Đà Nẵng, TP.HCM và quốc tế</li><li>Cơ hội thăng tiến rõ ràng, hỗ trợ thi chứng chỉ AWS/Azure/GCP</li><li>Môi trường thân thiện, nhiều hoạt động thể thao và teambuilding</li></ul>',
    logo: 'cmc-global.svg',
  },
  {
    _id: COMPANY_IDS.zalopay,
    name: 'ZaloPay',
    address: 'VNG Campus, Z06 Đường 13, Tân Thuận Đông, Quận 7, TP.HCM',
    description:
      '<h3>Giới thiệu ZaloPay</h3><p>Nền tảng thanh toán điện tử hàng đầu Việt Nam được tích hợp trực tiếp trong hệ sinh thái Zalo, phục vụ hàng chục triệu người dùng với tốc độ xử lý vượt trội.</p><ul><li>Bài toán High Concurrency, Distributed Systems, Golang & Java</li><li>Đội ngũ Product & Engineering trẻ trung, tốc độ ra quyết định nhanh</li><li>Phúc lợi hấp dẫn, bảo hiểm sức khỏe cho bản thân và người thân</li></ul>',
    logo: 'zalopay.svg',
  },
  {
    _id: COMPANY_IDS.base,
    name: 'Base.vn',
    address: 'Tầng 3, Tòa nhà Autumn, GoldSeason, 47 Nguyễn Tuân, Thanh Xuân, Hà Nội',
    description:
      '<h3>Giới thiệu Base.vn</h3><p>Nền tảng quản trị doanh nghiệp SaaS số 1 Việt Nam với hơn 9.000 doanh nghiệp khách hàng và hơn 60 ứng dụng quản trị công việc, nhân sự, tài chính.</p><ul><li>Sản phẩm B2B SaaS thuần Việt có tốc độ tăng trưởng ấn tượng</li><li>Kỹ sư được làm chủ trọn vẹn từ thiết kế đến triển khai sản phẩm</li><li>Văn hóa học hỏi liên tục, minh bạch và trao quyền</li></ul>',
    logo: 'base-vn.svg',
  },
  {
    _id: COMPANY_IDS.coccoc,
    name: 'Cốc Cốc',
    address: 'Tầng 8, Tòa nhà ICON4, 243A Đê La Thành, Đống Đa, Hà Nội',
    description:
      '<h3>Giới thiệu Cốc Cốc</h3><p>Trình duyệt và công cụ tìm kiếm Make in Vietnam phục vụ hơn 30 triệu người dùng. Tiên phong phát triển AI Search, NLP tiếng Việt và nền tảng quảng cáo số.</p><ul><li>Bài toán kỹ thuật sâu: Chromium C++, Search Engine, Big Data, AI</li><li>Môi trường làm việc quốc tế cùng các chuyên gia hàng đầu</li><li>Chế độ làm việc linh hoạt, gói đãi ngộ xứng đáng năng lực</li></ul>',
    logo: 'coccoc.svg',
  },
  {
    _id: COMPANY_IDS.gotit,
    name: 'Got It Vietnam',
    address: 'Tầng 9, Tòa nhà Detech II, 107 Nguyễn Phong Sắc, Cầu Giấy, Hà Nội',
    description:
      '<h3>Giới thiệu Got It Vietnam</h3><p>Công ty công nghệ có trụ sở tại Silicon Valley (Mỹ), chuyên xây dựng các sản phẩm Generative AI, Knowledge Management và Data Analytics cho doanh nghiệp toàn cầu.</p><ul><li>Làm việc theo tiêu chuẩn Silicon Valley ngay tại Việt Nam</li><li>100% dự án Product sử dụng Python, TypeScript, React và LLM</li><li>Mức lương cạnh tranh top đầu, văn hóa engineering xuất sắc</li></ul>',
    logo: 'got-it.svg',
  },
  {
    _id: COMPANY_IDS.sun,
    name: 'Sun* Inc.',
    address: 'Tầng 13, Keangnam Landmark 72, Phạm Hùng, Nam Từ Liêm, Hà Nội',
    description:
      '<h3>Giới thiệu Sun* Inc.</h3><p>Digital Creative Studio hàng đầu với thế mạnh phát triển sản phẩm khởi nghiệp sáng tạo cho thị trường Nhật Bản và toàn cầu, có mặt tại Hà Nội, Đà Nẵng và TP.HCM.</p><ul><li>Môi trường trẻ trung, văn hóa Open & Flat rất được yêu thích</li><li>Cộng đồng kỹ thuật sôi nổi (Viblo) và đào tạo nội bộ mạnh mẽ</li><li>Đa dạng công nghệ: Ruby, PHP, Node.js, React, Flutter, AI</li></ul>',
    logo: 'sun-asterisk.svg',
  },
  {
    _id: COMPANY_IDS.axon,
    name: 'Axon Active Vietnam',
    address: 'Tòa nhà Hải Âu, 39B Trường Sơn, Tân Bình, TP.HCM',
    description:
      '<h3>Giới thiệu Axon Active Vietnam</h3><p>Công ty phần mềm Thụy Sĩ tiên phong áp dụng Agile/Scrum tại Việt Nam với các văn phòng tại TP.HCM, Đà Nẵng và Cần Thơ.</p><ul><li>Môi trường chuẩn Châu Âu, minh bạch, cân bằng công việc - cuộc sống</li><li>Dự án dài hạn với khách hàng Thụy Sĩ, Đức, Mỹ, Úc</li><li>15+ ngày phép năm, bảo hiểm sức khỏe cao cấp và trợ cấp học tập</li></ul>',
    logo: 'axon-active.svg',
  },
];

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const jobDesc = (role: string, stack: string[], highlights: string[]) =>
  `<h3>Mô tả công việc</h3><ul><li>Tham gia thiết kế, phát triển và tối ưu hệ thống cho vị trí <strong>${role}</strong>.</li><li>Phối hợp chặt chẽ cùng Product Manager, Designer và QA để đảm bảo chất lượng và tiến độ sản phẩm.</li><li>Tham gia code review, viết unit test và cải tiến hiệu năng hệ thống.</li></ul><h3>Yêu cầu ứng viên</h3><ul><li>Có kinh nghiệm thực tế với: <strong>${stack.join(', ')}</strong>.</li><li>Tư duy giải quyết vấn đề tốt, chủ động trong công việc và giao tiếp nhóm hiệu quả.</li><li>Hiểu biết về Git, CI/CD, thiết kế hệ thống và quy trình Agile/Scrum.</li></ul><h3>Quyền lợi</h3><ul>${highlights.map((h) => `<li>${h}</li>`).join('')}</ul>`;

const makeCompanyRef = (id: mongoose.Types.ObjectId, name: string, logo: string) => ({
  _id: id,
  name,
  logo,
});

export const INIT_JOBS = [
  // 1. FPT Software (3 jobs)
  {
    name: 'Senior Frontend Developer (ReactJS / TypeScript)',
    skills: ['REACT.JS', 'TYPESCRIPT', 'REDUX', 'NEXT.JS'],
    location: 'HANOI',
    salary: 35000000,
    quantity: 5,
    level: 'SENIOR',
    description: jobDesc('Senior Frontend Developer', ['ReactJS', 'TypeScript', 'Next.js', 'Redux Toolkit'], ['Lương tháng 13 + thưởng dự án hấp dẫn', 'Cơ hội onsite tại Nhật Bản / Châu Âu', 'Bảo hiểm FPT Care cho bản thân và gia đình']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.fpt, 'FPT Software', 'fpt-software.svg'),
  },
  {
    name: 'Java Backend Engineer (Spring Boot / Microservices)',
    skills: ['JAVA', 'SPRING BOOT', 'MICROSERVICES', 'POSTGRESQL'],
    location: 'DANANG',
    salary: 28000000,
    quantity: 8,
    level: 'MIDDLE',
    description: jobDesc('Java Backend Engineer', ['Java 17+', 'Spring Boot', 'Microservices', 'Kafka', 'PostgreSQL'], ['Làm việc tại FPT Complex Đà Nẵng hiện đại', 'Tài trợ 100% lệ phí thi chứng chỉ AWS/Java', 'Review lương 2 lần/năm']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.fpt, 'FPT Software', 'fpt-software.svg'),
  },
  {
    name: 'Fresher Cloud DevOps Engineer (AWS / Docker)',
    skills: ['AWS', 'DOCKER', 'LINUX', 'CI/CD'],
    location: 'HANOI',
    salary: 12000000,
    quantity: 10,
    level: 'FRESHER',
    description: jobDesc('Fresher Cloud DevOps Engineer', ['AWS', 'Docker', 'Linux', 'GitHub Actions'], ['Được đào tạo bài bản 2 tháng có lương', 'Mentor 1-1 từ Senior DevOps', 'Lộ trình lên Junior sau 6 tháng']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(60),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.fpt, 'FPT Software', 'fpt-software.svg'),
  },

  // 2. VNG Corporation (3 jobs)
  {
    name: 'Senior Backend Developer (NestJS / Node.js)',
    skills: ['NEST.JS', 'NODE.JS', 'MONGODB', 'REDIS'],
    location: 'HOCHIMINH',
    salary: 42000000,
    quantity: 3,
    level: 'SENIOR',
    description: jobDesc('Senior Backend Developer', ['NestJS', 'Node.js', 'MongoDB', 'Redis', 'Kafka'], ['Làm việc tại VNG Campus Quận 7 với phòng gym, hồ bơi', 'Gói thu nhập 14-16 tháng lương/năm', 'Cấp MacBook Pro và màn hình 4K']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.vng, 'VNG Corporation', 'vng-corporation.svg'),
  },
  {
    name: 'AI / Machine Learning Engineer (NLP & LLM)',
    skills: ['PYTHON', 'PYTORCH', 'AI/ML', 'DOCKER'],
    location: 'HOCHIMINH',
    salary: 55000000,
    quantity: 2,
    level: 'SENIOR',
    description: jobDesc('AI / Machine Learning Engineer', ['Python', 'PyTorch', 'LLM Fine-tuning', 'MLOps'], ['Tiếp cận cụm GPU quy mô lớn cho bài toán AI tiếng Việt', 'Thưởng hiệu suất và cổ phiếu ưu đãi', 'Môi trường nghiên cứu ứng dụng hàng đầu']),
    startDate: daysFromNow(-6),
    endDate: daysFromNow(55),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.vng, 'VNG Corporation', 'vng-corporation.svg'),
  },
  {
    name: 'Intern Software Engineer (Fullstack JS)',
    skills: ['REACT.JS', 'NODE.JS', 'TYPESCRIPT', 'GIT'],
    location: 'HOCHIMINH',
    salary: 8000000,
    quantity: 6,
    level: 'INTERN',
    description: jobDesc('Intern Software Engineer', ['JavaScript', 'TypeScript', 'ReactJS', 'Node.js'], ['Trợ cấp thực tập 8 triệu + hỗ trợ ăn trưa', 'Cơ hội trở thành nhân viên chính thức sau 3 tháng', 'Tham gia dự án thật cùng đội ngũ kỹ sư VNG']),
    startDate: daysFromNow(-1),
    endDate: daysFromNow(35),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.vng, 'VNG Corporation', 'vng-corporation.svg'),
  },

  // 3. Viettel Solutions (3 jobs)
  {
    name: 'Data Engineer (Spark / Hadoop / Airflow)',
    skills: ['PYTHON', 'SQL', 'BIG DATA', 'KAFKA'],
    location: 'HANOI',
    salary: 38000000,
    quantity: 4,
    level: 'MIDDLE',
    description: jobDesc('Data Engineer', ['Python', 'Apache Spark', 'Kafka', 'Airflow', 'SQL'], ['Xây dựng Data Lakehouse quy mô hàng trăm TB', 'Thưởng quý, thưởng năm và chế độ phúc lợi Tập đoàn', 'Môi trường chuyên nghiệp, ổn định lâu dài']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.viettel, 'Viettel Solutions', 'viettel-solutions.svg'),
  },
  {
    name: 'DevSecOps / Kubernetes Platform Engineer',
    skills: ['KUBERNETES', 'DOCKER', 'TERRAFORM', 'LINUX'],
    location: 'HANOI',
    salary: 45000000,
    quantity: 3,
    level: 'SENIOR',
    description: jobDesc('DevSecOps Engineer', ['Kubernetes', 'Docker', 'Terraform', 'Prometheus', 'CI/CD'], ['Vận hành hạ tầng Cloud quy mô quốc gia', 'Thu nhập cạnh tranh, thưởng sáng kiến công nghệ', 'Hỗ trợ đào tạo chứng chỉ CKA/CKS']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.viettel, 'Viettel Solutions', 'viettel-solutions.svg'),
  },
  {
    name: 'Junior Backend Developer (Java / Spring)',
    skills: ['JAVA', 'SPRING BOOT', 'MYSQL', 'REST API'],
    location: 'HANOI',
    salary: 18000000,
    quantity: 5,
    level: 'JUNIOR',
    description: jobDesc('Junior Backend Developer', ['Java', 'Spring Boot', 'MySQL', 'Redis'], ['Đào tạo chuyên sâu về kiến trúc hệ thống lớn', 'Phụ cấp ăn trưa, gửi xe và khám sức khỏe định kỳ', 'Lộ trình thăng tiến minh bạch']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.viettel, 'Viettel Solutions', 'viettel-solutions.svg'),
  },

  // 4. Shopee Vietnam (3 jobs)
  {
    name: 'Senior Golang Backend Engineer',
    skills: ['GOLANG', 'MYSQL', 'REDIS', 'KAFKA'],
    location: 'HOCHIMINH',
    salary: 50000000,
    quantity: 4,
    level: 'SENIOR',
    description: jobDesc('Senior Golang Backend Engineer', ['Golang', 'MySQL', 'Redis', 'Kafka', 'gRPC'], ['Giải quyết bài toán Flash Sale hàng triệu request/phút', 'Thưởng hiệu suất cao, bảo hiểm sức khỏe cao cấp', 'Văn phòng trung tâm Quận 1, pantry đầy đủ']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.shopee, 'Shopee Vietnam', 'shopee-vietnam.svg'),
  },
  {
    name: 'Frontend Engineer (ReactJS / Performance)',
    skills: ['REACT.JS', 'TYPESCRIPT', 'WEBPACK', 'CSS'],
    location: 'HOCHIMINH',
    salary: 32000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Frontend Engineer', ['ReactJS', 'TypeScript', 'Web Performance', 'Micro-frontends'], ['Phát triển giao diện Seller Centre và Buyer Web', 'Làm việc với đội ngũ sản phẩm khu vực SEA', 'Lương tháng 13 + thưởng hiệu suất']),
    startDate: daysFromNow(-7),
    endDate: daysFromNow(38),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.shopee, 'Shopee Vietnam', 'shopee-vietnam.svg'),
  },
  {
    name: 'QA Automation Engineer (Python / Selenium)',
    skills: ['QA/TESTER', 'PYTHON', 'SELENIUM', 'API TESTING'],
    location: 'HANOI',
    salary: 24000000,
    quantity: 4,
    level: 'MIDDLE',
    description: jobDesc('QA Automation Engineer', ['Python', 'Selenium', 'Playwright', 'CI/CD Testing'], ['Xây dựng framework kiểm thử tự động toàn hệ thống', 'Môi trường trẻ trung, hỗ trợ học tập', 'Chế độ nghỉ phép và bảo hiểm đầy đủ']),
    startDate: daysFromNow(-1),
    endDate: daysFromNow(42),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.shopee, 'Shopee Vietnam', 'shopee-vietnam.svg'),
  },

  // 5. Grab Vietnam (3 jobs)
  {
    name: 'Senior Mobile Engineer (Flutter / iOS)',
    skills: ['FLUTTER', 'SWIFT', 'DART', 'MOBILE'],
    location: 'HOCHIMINH',
    salary: 48000000,
    quantity: 2,
    level: 'SENIOR',
    description: jobDesc('Senior Mobile Engineer', ['Flutter', 'Dart', 'Swift', 'Clean Architecture'], ['Xây dựng tính năng cho siêu ứng dụng hàng chục triệu người dùng', 'Hybrid working linh hoạt, cấp MacBook Pro', 'Gói phúc lợi GrabFlex tự chọn hàng năm']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.grab, 'Grab Vietnam', 'grab-vietnam.svg'),
  },
  {
    name: 'Fullstack Software Engineer (Go / React)',
    skills: ['GOLANG', 'REACT.JS', 'TYPESCRIPT', 'AWS'],
    location: 'HOCHIMINH',
    salary: 36000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Fullstack Software Engineer', ['Golang', 'ReactJS', 'TypeScript', 'AWS'], ['Hợp tác trực tiếp với Grab Engineering Singapore', 'Cơ hội học hỏi hệ thống phân tán quy mô lớn', 'Ngân sách học tập và phát triển cá nhân']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.grab, 'Grab Vietnam', 'grab-vietnam.svg'),
  },
  {
    name: 'Data Scientist (Pricing & Matching)',
    skills: ['PYTHON', 'SQL', 'AI/ML', 'DATA SCIENCE'],
    location: 'HOCHIMINH',
    salary: 52000000,
    quantity: 2,
    level: 'SENIOR',
    description: jobDesc('Data Scientist', ['Python', 'SQL', 'Machine Learning', 'A/B Testing'], ['Tối ưu thuật toán điều phối và định giá thời gian thực', 'Thu nhập top thị trường + cổ phiếu thưởng', 'Đội ngũ chuyên gia quốc tế']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(60),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.grab, 'Grab Vietnam', 'grab-vietnam.svg'),
  },

  // 6. MoMo (3 jobs)
  {
    name: 'Backend Engineer (Java / Vert.x / Fintech)',
    skills: ['JAVA', 'MICROSERVICES', 'REDIS', 'POSTGRESQL'],
    location: 'HOCHIMINH',
    salary: 35000000,
    quantity: 4,
    level: 'MIDDLE',
    description: jobDesc('Backend Engineer (Fintech)', ['Java', 'Spring Boot / Vert.x', 'PostgreSQL', 'Redis'], ['Phát triển core thanh toán phục vụ 31+ triệu người dùng', 'Thưởng dự án + lương tháng 13 + bảo hiểm sức khỏe', 'Văn phòng hiện đại tại Phú Mỹ Hưng']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.momo, 'MoMo (M_Service)', 'momo.svg'),
  },
  {
    name: 'React Native Developer (Super App)',
    skills: ['REACT NATIVE', 'TYPESCRIPT', 'REDUX', 'MOBILE'],
    location: 'HOCHIMINH',
    salary: 30000000,
    quantity: 5,
    level: 'MIDDLE',
    description: jobDesc('React Native Developer', ['React Native', 'TypeScript', 'Redux', 'Native Modules'], ['Phát triển hệ sinh thái Mini App trên MoMo', 'Môi trường sáng tạo, khuyến khích thử nghiệm ý tưởng mới', 'Gói đãi ngộ cạnh tranh, review lương định kỳ']),
    startDate: daysFromNow(-6),
    endDate: daysFromNow(44),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.momo, 'MoMo (M_Service)', 'momo.svg'),
  },
  {
    name: 'Product Designer (UI/UX Fintech)',
    skills: ['UI/UX', 'FIGMA', 'DESIGN SYSTEM', 'PRODUCT'],
    location: 'HOCHIMINH',
    salary: 26000000,
    quantity: 2,
    level: 'MIDDLE',
    description: jobDesc('Product Designer (UI/UX)', ['Figma', 'Design System', 'User Research', 'Prototyping'], ['Thiết kế trải nghiệm cho hàng chục triệu người dùng Việt', 'Làm việc trực tiếp cùng đội ngũ Product & Research', 'Môi trường cởi mở, tôn trọng sáng tạo']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(36),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.momo, 'MoMo (M_Service)', 'momo.svg'),
  },

  // 7. Tiki (2 jobs)
  {
    name: 'Backend Developer (Golang / E-commerce)',
    skills: ['GOLANG', 'POSTGRESQL', 'KAFKA', 'KUBERNETES'],
    location: 'HOCHIMINH',
    salary: 32000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Backend Developer (Golang)', ['Golang', 'PostgreSQL', 'Kafka', 'Kubernetes'], ['Xây dựng hệ thống quản lý kho vận và đơn hàng TikiNOW', 'Lương thưởng hấp dẫn, hỗ trợ ăn trưa', 'Môi trường kỹ thuật cởi mở, học hỏi nhanh']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.tiki, 'Tiki Corporation', 'tiki.svg'),
  },
  {
    name: 'Junior Frontend Developer (Next.js / React)',
    skills: ['NEXT.JS', 'REACT.JS', 'TYPESCRIPT', 'TAILWIND'],
    location: 'HOCHIMINH',
    salary: 18000000,
    quantity: 4,
    level: 'JUNIOR',
    description: jobDesc('Junior Frontend Developer', ['Next.js', 'ReactJS', 'TypeScript', 'Tailwind CSS'], ['Tối ưu SEO và tốc độ tải trang cho sàn TMĐT lớn', 'Được hướng dẫn trực tiếp từ Senior Frontend', 'Thưởng hiệu suất và voucher mua sắm nội bộ']),
    startDate: daysFromNow(-1),
    endDate: daysFromNow(35),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.tiki, 'Tiki Corporation', 'tiki.svg'),
  },

  // 8. VNPay (3 jobs)
  {
    name: 'Senior Java Developer (Payment Gateway)',
    skills: ['JAVA', 'SPRING BOOT', 'ORACLE', 'REDIS'],
    location: 'HANOI',
    salary: 40000000,
    quantity: 4,
    level: 'SENIOR',
    description: jobDesc('Senior Java Developer', ['Java', 'Spring Boot', 'Oracle DB', 'Redis', 'RabbitMQ'], ['Phát triển cổng thanh toán VNPAY-QR và Mobile Banking', 'Thu nhập 15-17 tháng lương/năm', 'Bảo hiểm sức khỏe cao cấp cho nhân viên và người thân']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.vnpay, 'VNPay', 'vnpay.svg'),
  },
  {
    name: 'Mobile Developer (Android / Kotlin)',
    skills: ['ANDROID', 'KOTLIN', 'MOBILE', 'REST API'],
    location: 'HANOI',
    salary: 28000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Android Developer (Kotlin)', ['Kotlin', 'Jetpack Compose', 'MVVM', 'Clean Architecture'], ['Phát triển ứng dụng Ví VNPAY và Banking cho đối tác', 'Thưởng lễ tết, du lịch công ty hàng năm', 'Không gian làm việc hiện đại trung tâm Đống Đa']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(42),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.vnpay, 'VNPay', 'vnpay.svg'),
  },
  {
    name: 'Security Engineer (AppSec / Pentest)',
    skills: ['SECURITY', 'PENTEST', 'OWASP', 'LINUX'],
    location: 'HANOI',
    salary: 36000000,
    quantity: 2,
    level: 'MIDDLE',
    description: jobDesc('Security Engineer', ['OWASP Top 10', 'Penetration Testing', 'PCI-DSS', 'DevSecOps'], ['Đảm bảo an toàn bảo mật cho hệ sinh thái thanh toán số', 'Tài trợ thi chứng chỉ OSCP, CEH', 'Phúc lợi vượt trội ngành Fintech']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.vnpay, 'VNPay', 'vnpay.svg'),
  },

  // 9. Techcombank Digital (3 jobs)
  {
    name: 'Cloud Solution Architect (AWS)',
    skills: ['AWS', 'KUBERNETES', 'MICROSERVICES', 'TERRAFORM'],
    location: 'HANOI',
    salary: 65000000,
    quantity: 2,
    level: 'SENIOR',
    description: jobDesc('Cloud Solution Architect', ['AWS Solutions Architect', 'Kubernetes', 'Terraform', 'Banking Architecture'], ['Thiết kế kiến trúc Cloud-native cho ngân hàng số hàng đầu', 'Gói thu nhập top đầu thị trường + thưởng năm cao', 'Hỗ trợ gói vay ưu đãi nhân viên ngân hàng']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(60),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.techcombank, 'Techcombank Digital', 'techcombank.svg'),
  },
  {
    name: 'Backend Developer (Node.js / NestJS / AWS)',
    skills: ['NEST.JS', 'NODE.JS', 'TYPESCRIPT', 'AWS'],
    location: 'HANOI',
    salary: 34000000,
    quantity: 5,
    level: 'MIDDLE',
    description: jobDesc('Backend Developer (NestJS)', ['NestJS', 'TypeScript', 'PostgreSQL', 'AWS Lambda/ECS'], ['Xây dựng các dịch vụ ngân hàng số thế hệ mới', 'Thưởng hiệu quả kinh doanh hấp dẫn', 'Môi trường Agile chuyên nghiệp']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.techcombank, 'Techcombank Digital', 'techcombank.svg'),
  },
  {
    name: 'Business Analyst (Digital Banking)',
    skills: ['BUSINESS ANALYST', 'SQL', 'AGILE', 'FINTECH'],
    location: 'HOCHIMINH',
    salary: 28000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Business Analyst', ['Requirement Analysis', 'BPMN/UML', 'SQL', 'Agile/Scrum'], ['Phân tích nghiệp vụ cho ứng dụng Techcombank Mobile', 'Cơ hội phát triển lên Product Owner', 'Chế độ đãi ngộ và bảo hiểm toàn diện']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.techcombank, 'Techcombank Digital', 'techcombank.svg'),
  },

  // 10. KMS Technology (2 jobs)
  {
    name: 'Fullstack Developer (.NET Core / Angular)',
    skills: ['C#', '.NET', 'ANGULAR', 'SQL SERVER'],
    location: 'HOCHIMINH',
    salary: 32000000,
    quantity: 4,
    level: 'MIDDLE',
    description: jobDesc('Fullstack Developer (.NET / Angular)', ['C#', '.NET Core', 'Angular', 'SQL Server', 'Azure'], ['Làm việc trực tiếp với khách hàng doanh nghiệp Mỹ', 'Môi trường Work-Life Balance, không OT', 'Lương tháng 13 + thưởng hiệu suất + bảo hiểm cao cấp']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.kms, 'KMS Technology', 'kms-technology.svg'),
  },
  {
    name: 'Automation QA Engineer (Katalon / Playwright)',
    skills: ['QA/TESTER', 'TYPESCRIPT', 'PLAYWRIGHT', 'CI/CD'],
    location: 'DANANG',
    salary: 22000000,
    quantity: 5,
    level: 'JUNIOR',
    description: jobDesc('Automation QA Engineer', ['Playwright', 'Katalon', 'TypeScript', 'REST API Testing'], ['Tham gia phát triển và kiểm thử sản phẩm phần mềm toàn cầu', 'Đào tạo tiếng Anh giao tiếp miễn phí tại công ty', 'Chế độ chăm sóc sức khỏe toàn diện']),
    startDate: daysFromNow(-1),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.kms, 'KMS Technology', 'kms-technology.svg'),
  },

  // 11. NashTech Vietnam (2 jobs)
  {
    name: 'Senior .NET Backend Engineer (Azure)',
    skills: ['C#', '.NET', 'AZURE', 'MICROSERVICES'],
    location: 'HOCHIMINH',
    salary: 42000000,
    quantity: 4,
    level: 'SENIOR',
    description: jobDesc('Senior .NET Backend Engineer', ['C#', '.NET 8', 'Azure Cloud', 'Microservices'], ['Dự án Enterprise dài hạn với đối tác UK & Australia', 'Chính sách Hybrid 2 ngày/tuần tại văn phòng', '18 ngày phép năm + thưởng cuối năm']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.nashtech, 'NashTech Vietnam', 'nashtech.svg'),
  },
  {
    name: 'Frontend Developer (ReactJS / GraphQL)',
    skills: ['REACT.JS', 'TYPESCRIPT', 'GRAPHQL', 'TAILWIND'],
    location: 'DANANG',
    salary: 25000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Frontend Developer (ReactJS)', ['ReactJS', 'TypeScript', 'GraphQL', 'Jest'], ['Môi trường quốc tế, sử dụng tiếng Anh hàng ngày', 'Tài trợ khóa học Udemy & chứng chỉ quốc tế', 'Du lịch nghỉ dưỡng công ty hàng năm']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.nashtech, 'NashTech Vietnam', 'nashtech.svg'),
  },

  // 12. Bosch Global Software Vietnam (2 jobs)
  {
    name: 'Embedded C/C++ Software Engineer (Automotive)',
    skills: ['C/C++', 'EMBEDDED', 'LINUX', 'AUTOSAR'],
    location: 'HOCHIMINH',
    salary: 30000000,
    quantity: 6,
    level: 'MIDDLE',
    description: jobDesc('Embedded C/C++ Engineer', ['C/C++', 'Embedded Linux', 'AUTOSAR', 'CAN Protocol'], ['Phát triển phần mềm cho các hãng xe hàng đầu thế giới', 'Cơ hội đào tạo tại Đức và Nhật Bản', 'Bảo hiểm sức khỏe Bosch cho cả gia đình']),
    startDate: daysFromNow(-6),
    endDate: daysFromNow(55),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.bosch, 'Bosch Global Software Vietnam', 'bosch-vietnam.svg'),
  },
  {
    name: 'Fresher Java / Fullstack Developer',
    skills: ['JAVA', 'SPRING BOOT', 'REACT.JS', 'SQL'],
    location: 'HOCHIMINH',
    salary: 14000000,
    quantity: 8,
    level: 'FRESHER',
    description: jobDesc('Fresher Java Fullstack Developer', ['Java', 'Spring Boot', 'ReactJS', 'SQL'], ['Chương trình Fresher chuẩn Đức, đào tạo chuyên sâu', 'Môi trường đa quốc gia, lộ trình phát triển rõ ràng', 'Lương tháng 13 + thưởng hiệu suất']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.bosch, 'Bosch Global Software Vietnam', 'bosch-vietnam.svg'),
  },

  // 13. NAB Innovation Centre Vietnam (3 jobs)
  {
    name: 'Senior Fullstack Engineer (Node.js / React / AWS)',
    skills: ['NODE.JS', 'REACT.JS', 'TYPESCRIPT', 'AWS'],
    location: 'HOCHIMINH',
    salary: 52000000,
    quantity: 4,
    level: 'SENIOR',
    description: jobDesc('Senior Fullstack Engineer', ['Node.js', 'ReactJS', 'TypeScript', 'AWS', 'Microservices'], ['Văn hóa kỹ thuật Úc: không OT, linh hoạt Hybrid', 'Gói thu nhập top đầu + thưởng hiệu suất năm', 'Đào tạo miễn phí AWS Solutions Architect']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.nab, 'NAB Innovation Centre Vietnam', 'nab-vietnam.svg'),
  },
  {
    name: 'Java Microservices Engineer',
    skills: ['JAVA', 'SPRING BOOT', 'AWS', 'KAFKA'],
    location: 'HANOI',
    salary: 40000000,
    quantity: 5,
    level: 'MIDDLE',
    description: jobDesc('Java Microservices Engineer', ['Java 17', 'Spring Boot', 'Kafka', 'AWS'], ['Làm việc tại văn phòng NAB Hà Nội hiện đại', 'Môi trường 100% tiếng Anh với đồng nghiệp Úc', '20 ngày phép năm + ngày nghỉ sinh nhật']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(48),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.nab, 'NAB Innovation Centre Vietnam', 'nab-vietnam.svg'),
  },
  {
    name: 'Intern Cloud & Backend Developer (StarCamp)',
    skills: ['NODE.JS', 'JAVA', 'AWS', 'GIT'],
    location: 'HOCHIMINH',
    salary: 9000000,
    quantity: 10,
    level: 'INTERN',
    description: jobDesc('Intern Software Engineer (NAB StarCamp)', ['JavaScript / Java', 'REST API', 'Git', 'Cloud Basics'], ['Trợ cấp thực tập cao nhất thị trường', 'Đào tạo trực tiếp bởi chuyên gia NAB', 'Tỷ lệ chuyển đổi lên nhân viên chính thức > 85%']),
    startDate: daysFromNow(-1),
    endDate: daysFromNow(30),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.nab, 'NAB Innovation Centre Vietnam', 'nab-vietnam.svg'),
  },

  // 14. CMC Global (2 jobs)
  {
    name: 'Vue.js / Nuxt.js Frontend Developer',
    skills: ['VUE.JS', 'TYPESCRIPT', 'TAILWIND', 'REST API'],
    location: 'HANOI',
    salary: 24000000,
    quantity: 4,
    level: 'MIDDLE',
    description: jobDesc('Vue.js Frontend Developer', ['Vue 3', 'Nuxt.js', 'TypeScript', 'Tailwind CSS'], ['Dự án sản phẩm cho khách hàng Nhật Bản và Singapore', 'Thưởng chứng chỉ ngoại ngữ (JLPT/TOEIC)', 'Bảo hiểm sức khỏe và du lịch hàng năm']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.cmc, 'CMC Global', 'cmc-global.svg'),
  },
  {
    name: 'Python Backend Developer (FastAPI / Django)',
    skills: ['PYTHON', 'DJANGO', 'POSTGRESQL', 'DOCKER'],
    location: 'DANANG',
    salary: 27000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Python Backend Developer', ['Python', 'FastAPI', 'Django', 'PostgreSQL', 'Docker'], ['Làm việc tại văn phòng CMC Đà Nẵng', 'Môi trường thân thiện, review lương 2 lần/năm', 'Hỗ trợ thi chứng chỉ Cloud AWS/GCP']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.cmc, 'CMC Global', 'cmc-global.svg'),
  },

  // 15. ZaloPay (3 jobs)
  {
    name: 'Senior Backend Engineer (Golang / Distributed Systems)',
    skills: ['GOLANG', 'REDIS', 'KAFKA', 'MYSQL'],
    location: 'HOCHIMINH',
    salary: 48000000,
    quantity: 3,
    level: 'SENIOR',
    description: jobDesc('Senior Backend Engineer (ZaloPay)', ['Golang', 'Distributed Systems', 'Kafka', 'Redis'], ['Xây dựng hệ thống ví điện tử chịu tải cực cao', 'Gói thu nhập cạnh tranh + thưởng cuối năm lớn', 'Làm việc tại VNG Campus tiện nghi']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(42),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.zalopay, 'ZaloPay', 'zalopay.svg'),
  },
  {
    name: 'iOS Developer (Swift / SwiftUI)',
    skills: ['SWIFT', 'IOS', 'MOBILE', 'REST API'],
    location: 'HOCHIMINH',
    salary: 33000000,
    quantity: 2,
    level: 'MIDDLE',
    description: jobDesc('iOS Developer', ['Swift', 'SwiftUI', 'UIKit', 'Performance Optimization'], ['Phát triển ứng dụng ZaloPay cho hàng triệu người dùng iOS', 'Cấp MacBook Pro mới nhất + thiết bị test', 'Môi trường kỹ thuật trẻ trung, năng động']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.zalopay, 'ZaloPay', 'zalopay.svg'),
  },
  {
    name: 'Data Analyst (Growth & Fintech)',
    skills: ['SQL', 'PYTHON', 'DATA ANALYST', 'POWER BI'],
    location: 'HOCHIMINH',
    salary: 23000000,
    quantity: 3,
    level: 'JUNIOR',
    description: jobDesc('Data Analyst', ['SQL', 'Python', 'Looker / Power BI', 'Product Analytics'], ['Phân tích hành vi người dùng và tối ưu chiến dịch tăng trưởng', 'Làm việc trực tiếp với Product Manager', 'Lộ trình phát triển lên Senior DA / Data Scientist']),
    startDate: daysFromNow(-1),
    endDate: daysFromNow(38),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.zalopay, 'ZaloPay', 'zalopay.svg'),
  },

  // 16. Base.vn (2 jobs)
  {
    name: 'Fullstack Web Developer (PHP / Node.js / React)',
    skills: ['NODE.JS', 'REACT.JS', 'MYSQL', 'TYPESCRIPT'],
    location: 'HANOI',
    salary: 26000000,
    quantity: 4,
    level: 'MIDDLE',
    description: jobDesc('Fullstack Web Developer', ['Node.js', 'ReactJS', 'TypeScript', 'MySQL'], ['Xây dựng sản phẩm B2B SaaS phục vụ 9.000+ doanh nghiệp', 'Được trao quyền làm chủ tính năng từ A-Z', 'Văn hóa minh bạch, học hỏi nhanh']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.base, 'Base.vn', 'base-vn.svg'),
  },
  {
    name: 'Junior Mobile Developer (Flutter)',
    skills: ['FLUTTER', 'DART', 'MOBILE', 'FIREBASE'],
    location: 'HANOI',
    salary: 17000000,
    quantity: 3,
    level: 'JUNIOR',
    description: jobDesc('Junior Flutter Developer', ['Flutter', 'Dart', 'Firebase', 'REST API'], ['Phát triển bộ ứng dụng di động Base Work+', 'Mentor sát sao từ Tech Lead', 'Review lương 2 lần/năm + thưởng hiệu suất']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.base, 'Base.vn', 'base-vn.svg'),
  },

  // 17. Cốc Cốc (2 jobs)
  {
    name: 'Senior Search & NLP Engineer (Python / C++)',
    skills: ['PYTHON', 'C/C++', 'AI/ML', 'ELASTICSEARCH'],
    location: 'HANOI',
    salary: 50000000,
    quantity: 2,
    level: 'SENIOR',
    description: jobDesc('Senior Search & NLP Engineer', ['Python', 'C++', 'Elasticsearch', 'NLP / LLM'], ['Phát triển công cụ tìm kiếm AI phục vụ 30+ triệu người dùng', 'Bài toán Big Data và Search Ranking cực kỳ thú vị', 'Thu nhập cạnh tranh, giờ làm việc linh hoạt']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.coccoc, 'Cốc Cốc', 'coccoc.svg'),
  },
  {
    name: 'Backend Developer (NestJS / Microservices)',
    skills: ['NEST.JS', 'TYPESCRIPT', 'POSTGRESQL', 'DOCKER'],
    location: 'HANOI',
    salary: 30000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Backend Developer (NestJS)', ['NestJS', 'TypeScript', 'PostgreSQL', 'Redis', 'Docker'], ['Phát triển nền tảng quảng cáo số Cốc Cốc Ads', 'Môi trường cởi mở, ăn sáng/trưa miễn phí tại công ty', 'Bảo hiểm sức khỏe cao cấp']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(42),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.coccoc, 'Cốc Cốc', 'coccoc.svg'),
  },

  // 18. Got It Vietnam (2 jobs)
  {
    name: 'Senior AI Fullstack Engineer (Python / React / LLM)',
    skills: ['PYTHON', 'REACT.JS', 'TYPESCRIPT', 'AI/ML'],
    location: 'HANOI',
    salary: 58000000,
    quantity: 2,
    level: 'SENIOR',
    description: jobDesc('Senior AI Fullstack Engineer', ['Python', 'FastAPI', 'ReactJS', 'TypeScript', 'OpenAI/LLM'], ['Xây dựng sản phẩm Generative AI cho thị trường Mỹ', 'Làm việc theo chuẩn Silicon Valley, lương USD/VND top đầu', 'Chế độ nghỉ phép linh hoạt, làm việc Hybrid']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.gotit, 'Got It Vietnam', 'got-it.svg'),
  },
  {
    name: 'Backend Engineer (Python / FastAPI / AWS)',
    skills: ['PYTHON', 'AWS', 'POSTGRESQL', 'DOCKER'],
    location: 'HANOI',
    salary: 36000000,
    quantity: 3,
    level: 'MIDDLE',
    description: jobDesc('Python Backend Engineer', ['Python', 'FastAPI', 'PostgreSQL', 'AWS'], ['100% dự án Product với kiến trúc hiện đại', 'Cấp MacBook Pro và phụ cấp làm việc tại nhà', 'Văn hóa engineering tôn trọng chất lượng code']),
    startDate: daysFromNow(-1),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.gotit, 'Got It Vietnam', 'got-it.svg'),
  },

  // 19. Sun* Inc. (3 jobs)
  {
    name: 'Fullstack Developer (Node.js / Next.js)',
    skills: ['NODE.JS', 'NEXT.JS', 'TYPESCRIPT', 'POSTGRESQL'],
    location: 'HANOI',
    salary: 28000000,
    quantity: 5,
    level: 'MIDDLE',
    description: jobDesc('Fullstack Developer (Node.js / Next.js)', ['Node.js', 'Next.js', 'TypeScript', 'PostgreSQL'], ['Tham gia dự án startup sáng tạo của Nhật Bản', 'Văn hóa Open & Flat, hoạt động CLB đa dạng', 'Thưởng 2 lần/năm + phụ cấp tiếng Nhật']),
    startDate: daysFromNow(-4),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.sun, 'Sun* Inc.', 'sun-asterisk.svg'),
  },
  {
    name: 'Fresher Frontend Developer (ReactJS)',
    skills: ['REACT.JS', 'TYPESCRIPT', 'HTML/CSS', 'GIT'],
    location: 'DANANG',
    salary: 11000000,
    quantity: 6,
    level: 'FRESHER',
    description: jobDesc('Fresher Frontend Developer', ['ReactJS', 'TypeScript', 'HTML/CSS', 'Git'], ['Đào tạo bài bản với mentor giàu kinh nghiệm', 'Môi trường cực kỳ thân thiện cho sinh viên mới ra trường', 'Review lương 2 lần/năm']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(35),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.sun, 'Sun* Inc.', 'sun-asterisk.svg'),
  },
  {
    name: 'UI/UX Designer (Web & Mobile App)',
    skills: ['UI/UX', 'FIGMA', 'DESIGN SYSTEM', 'HTML/CSS'],
    location: 'HANOI',
    salary: 22000000,
    quantity: 2,
    level: 'JUNIOR',
    description: jobDesc('UI/UX Designer', ['Figma', 'Wireframing', 'Design System', 'Usability Testing'], ['Thiết kế sản phẩm số đa dạng lĩnh vực EdTech, HealthTech, FinTech', 'Cộng đồng Designer mạnh mẽ, chia sẻ hàng tuần', 'Văn phòng tại Landmark 72 hiện đại']),
    startDate: daysFromNow(-3),
    endDate: daysFromNow(40),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.sun, 'Sun* Inc.', 'sun-asterisk.svg'),
  },

  // 20. Axon Active Vietnam (2 jobs)
  {
    name: 'Senior Java Fullstack Engineer (Spring / Angular)',
    skills: ['JAVA', 'SPRING BOOT', 'ANGULAR', 'DOCKER'],
    location: 'HOCHIMINH',
    salary: 44000000,
    quantity: 3,
    level: 'SENIOR',
    description: jobDesc('Senior Java Fullstack Engineer', ['Java', 'Spring Boot', 'Angular', 'Docker', 'Agile/Scrum'], ['Làm việc trực tiếp với đội ngũ kỹ sư Thụy Sĩ', '15+ ngày phép năm, không OT, bảo hiểm cao cấp', 'Hỗ trợ học phí tiếng Anh và chứng chỉ Scrum/Cloud']),
    startDate: daysFromNow(-5),
    endDate: daysFromNow(50),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.axon, 'Axon Active Vietnam', 'axon-active.svg'),
  },
  {
    name: 'DevOps Engineer (AWS / Kubernetes / Terraform)',
    skills: ['AWS', 'KUBERNETES', 'TERRAFORM', 'CI/CD'],
    location: 'OTHER',
    salary: 35000000,
    quantity: 2,
    level: 'MIDDLE',
    description: jobDesc('DevOps Engineer (Cần Thơ / Remote)', ['AWS', 'Kubernetes', 'Terraform', 'GitLab CI'], ['Làm việc tại văn phòng Cần Thơ hoặc Hybrid linh hoạt', 'Môi trường chuẩn Châu Âu, minh bạch và tôn trọng cá nhân', 'Thưởng cuối năm + gói phúc lợi toàn diện']),
    startDate: daysFromNow(-2),
    endDate: daysFromNow(45),
    isActive: true,
    company: makeCompanyRef(COMPANY_IDS.axon, 'Axon Active Vietnam', 'axon-active.svg'),
  },
];
