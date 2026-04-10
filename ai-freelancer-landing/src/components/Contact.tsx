import { useState } from 'react'
import { motion } from 'framer-motion'
import { Send, Mail, MessageSquare, Sparkles, CheckCircle } from 'lucide-react'

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    message: '',
  })
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // 여기에 실제 폼 제출 로직 추가
    console.log('Form submitted:', formData)
    setIsSubmitted(true)
    setTimeout(() => setIsSubmitted(false), 3000)
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  return (
    <section id="contact" className="py-24 relative bg-surface/30">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          {/* Section Header */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-full glass-effect mb-6"
            >
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="text-sm text-textSecondary">연락하기</span>
            </motion.div>
            <h2 className="text-4xl sm:text-5xl font-bold mb-4">
              프로젝트를 <span className="gradient-text">시작하세요</span>
            </h2>
            <p className="text-lg text-textSecondary max-w-2xl mx-auto">
              AI 솔루션으로 비즈니스의 다음 단계로 나아가세요. 지금 연락주시면
              무료 상담을 제공합니다.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            {/* Contact Info */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="space-y-8"
            >
              <div>
                <h3 className="text-2xl font-bold mb-6">연락처 정보</h3>
                <p className="text-textSecondary mb-8">
                  프로젝트에 대해 궁금한 점이 있으시면 언제든지 연락주세요.
                  빠르고 정확한 답변을 드리겠습니다.
                </p>
              </div>

              <div className="space-y-6">
                <motion.a
                  href="mailto:contact@aifreelancer.com"
                  className="flex items-center space-x-4 glass-effect p-6 rounded-xl hover:border-primary/50 transition-all group"
                  whileHover={{ x: 5 }}
                >
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Mail className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <div className="text-sm text-textSecondary mb-1">이메일</div>
                    <div className="text-text font-semibold">
                      contact@aifreelancer.com
                    </div>
                  </div>
                </motion.a>

                <motion.a
                  href="#"
                  className="flex items-center space-x-4 glass-effect p-6 rounded-xl hover:border-primary/50 transition-all group"
                  whileHover={{ x: 5 }}
                >
                  <div className="w-12 h-12 bg-secondary/10 rounded-lg flex items-center justify-center group-hover:bg-secondary/20 transition-colors">
                    <MessageSquare className="w-6 h-6 text-secondary" />
                  </div>
                  <div>
                    <div className="text-sm text-textSecondary mb-1">카카오톡</div>
                    <div className="text-text font-semibold">
                      AI 프리랜서 상담
                    </div>
                  </div>
                </motion.a>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-4 pt-8">
                <div className="glass-effect p-6 rounded-xl text-center">
                  <div className="text-3xl font-bold gradient-text mb-2">
                    24시간
                  </div>
                  <div className="text-sm text-textSecondary">평균 응답 시간</div>
                </div>
                <div className="glass-effect p-6 rounded-xl text-center">
                  <div className="text-3xl font-bold gradient-text mb-2">
                    100%
                  </div>
                  <div className="text-sm text-textSecondary">프로젝트 완료율</div>
                </div>
              </div>
            </motion.div>

            {/* Contact Form */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <form
                onSubmit={handleSubmit}
                className="glass-effect p-8 rounded-2xl border border-border/50 space-y-6"
              >
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium text-text mb-2"
                  >
                    이름 *
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text placeholder-textSecondary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                    placeholder="홍길동"
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-text mb-2"
                  >
                    이메일 *
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text placeholder-textSecondary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                    placeholder="your@email.com"
                  />
                </div>

                <div>
                  <label
                    htmlFor="company"
                    className="block text-sm font-medium text-text mb-2"
                  >
                    회사명
                  </label>
                  <input
                    type="text"
                    id="company"
                    name="company"
                    value={formData.company}
                    onChange={handleChange}
                    className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text placeholder-textSecondary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                    placeholder="회사명 (선택사항)"
                  />
                </div>

                <div>
                  <label
                    htmlFor="message"
                    className="block text-sm font-medium text-text mb-2"
                  >
                    프로젝트 설명 *
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    rows={6}
                    className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-text placeholder-textSecondary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none"
                    placeholder="프로젝트에 대해 간단히 설명해주세요..."
                  />
                </div>

                <motion.button
                  type="submit"
                  className="w-full px-8 py-4 bg-primary text-white rounded-xl font-semibold flex items-center justify-center space-x-2 glow-primary hover:bg-primary/90 transition-all"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {isSubmitted ? (
                    <>
                      <CheckCircle className="w-5 h-5" />
                      <span>전송 완료!</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      <span>메시지 보내기</span>
                    </>
                  )}
                </motion.button>
              </form>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}
