import { motion } from 'framer-motion'
import { Phone, Mail, MapPin, Facebook, Instagram, Twitter } from 'lucide-react'

const Footer = () => {
  const footerLinks = {
    services: [
      '심장내과',
      '신경과',
      '안과',
      '산부인과',
      '내과',
      '정형외과',
    ],
    about: [
      '병원소개',
      '의료진 소개',
      '시설 안내',
      '인증 및 수상',
      '채용정보',
      '공지사항',
    ],
    support: [
      '예약 안내',
      '진료 안내',
      '입원 안내',
      '건강검진',
      'FAQ',
      '문의하기',
    ],
  }

  return (
    <footer className="bg-surface border-t border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-8">
          {/* Brand */}
          <div className="lg:col-span-2">
            <div className="flex items-center space-x-2 mb-4">
              <div className="w-10 h-10 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center">
                <span className="text-white font-bold text-xl">M</span>
              </div>
              <span className="text-xl font-bold text-text">메디컬 센터</span>
            </div>
            <p className="text-textSecondary mb-6 max-w-md">
              환자 중심의 최고의 의료 서비스를 제공하는 신뢰할 수 있는 병원입니다.
              언제든지 편하게 문의해주세요.
            </p>
            <div className="flex space-x-4">
              {[Facebook, Instagram, Twitter].map((Icon, index) => (
                <motion.a
                  key={index}
                  href="#"
                  whileHover={{ scale: 1.1, y: -2 }}
                  whileTap={{ scale: 0.9 }}
                  className="w-10 h-10 bg-background border border-border rounded-lg flex items-center justify-center text-textSecondary hover:text-primary hover:border-primary transition-all"
                  aria-label="소셜 미디어"
                >
                  <Icon className="w-5 h-5" />
                </motion.a>
              ))}
            </div>
          </div>

          {/* Links */}
          <div>
            <h3 className="font-semibold text-text mb-4">진료과목</h3>
            <ul className="space-y-2">
              {footerLinks.services.map((link) => (
                <li key={link}>
                  <a
                    href="#"
                    className="text-textSecondary hover:text-primary transition-colors text-sm"
                  >
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-text mb-4">병원소개</h3>
            <ul className="space-y-2">
              {footerLinks.about.map((link) => (
                <li key={link}>
                  <a
                    href="#"
                    className="text-textSecondary hover:text-primary transition-colors text-sm"
                  >
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-text mb-4">고객지원</h3>
            <ul className="space-y-2">
              {footerLinks.support.map((link) => (
                <li key={link}>
                  <a
                    href="#"
                    className="text-textSecondary hover:text-primary transition-colors text-sm"
                  >
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Contact Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-8 border-t border-border">
          <div className="flex items-center space-x-3">
            <Phone className="w-5 h-5 text-primary" />
            <div>
              <div className="text-sm text-textSecondary">전화</div>
              <div className="text-text font-semibold">1588-0000</div>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Mail className="w-5 h-5 text-primary" />
            <div>
              <div className="text-sm text-textSecondary">이메일</div>
              <div className="text-text font-semibold">info@medicalcenter.com</div>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <MapPin className="w-5 h-5 text-primary" />
            <div>
              <div className="text-sm text-textSecondary">주소</div>
              <div className="text-text font-semibold">서울시 강남구 테헤란로 123</div>
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="pt-8 border-t border-border text-center">
          <p className="text-textSecondary text-sm">
            © 2025 메디컬 센터. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
