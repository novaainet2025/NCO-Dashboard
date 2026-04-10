import { motion } from 'framer-motion'
import { Quote, Star, Sparkles } from 'lucide-react'

const testimonials = [
  {
    name: '김대표',
    role: '스타트업 CEO',
    company: '테크노비즈',
    content:
      'AI 챗봇 구축 프로젝트를 통해 고객 서비스 품질이 크게 향상되었습니다. 응답 시간이 단축되고 고객 만족도가 높아져 비즈니스 성장에 큰 도움이 되었습니다.',
    rating: 5,
    image: 'https://images.pexels.com/photos/2182970/pexels-photo-2182970.jpeg?auto=compress&cs=tinysrgb&w=200',
  },
  {
    name: '이팀장',
    role: 'IT 팀장',
    company: '글로벌컴퍼니',
    content:
      '예측 분석 시스템을 도입한 후 재고 관리 효율성이 크게 개선되었습니다. 데이터 기반 의사결정이 가능해져 비용 절감과 수익성 향상을 동시에 달성할 수 있었습니다.',
    rating: 5,
    image: 'https://images.pexels.com/photos/2182971/pexels-photo-2182971.jpeg?auto=compress&cs=tinysrgb&w=200',
  },
  {
    name: '박과장',
    role: '제조업 과장',
    company: '스마트팩토리',
    content:
      '컴퓨터 비전 기반 품질 검사 시스템으로 생산 라인의 효율성이 극대화되었습니다. 검사 정확도가 높아져 불량률이 크게 감소했고, 인력 비용도 절감할 수 있었습니다.',
    rating: 5,
    image: 'https://images.pexels.com/photos/2182972/pexels-photo-2182972.jpeg?auto=compress&cs=tinysrgb&w=200',
  },
]

export default function Testimonials() {
  return (
    <section id="testimonials" className="py-24 relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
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
            <span className="text-sm text-textSecondary">고객 후기</span>
          </motion.div>
          <h2 className="text-4xl sm:text-5xl font-bold mb-4">
            고객들의 <span className="gradient-text">생생한 후기</span>
          </h2>
          <p className="text-lg text-textSecondary max-w-2xl mx-auto">
            함께 성장한 파트너들의 진솔한 이야기를 들어보세요
          </p>
        </motion.div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              whileHover={{ y: -8, scale: 1.02 }}
              className="glass-effect p-8 rounded-2xl border border-border/50 hover:border-primary/50 transition-all relative"
            >
              {/* Quote Icon */}
              <div className="absolute top-6 right-6 opacity-20">
                <Quote className="w-12 h-12 text-primary" />
              </div>

              {/* Rating */}
              <div className="flex space-x-1 mb-6">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star
                    key={i}
                    className="w-5 h-5 fill-warning text-warning"
                  />
                ))}
              </div>

              {/* Content */}
              <p className="text-textSecondary mb-6 leading-relaxed relative z-10">
                "{testimonial.content}"
              </p>

              {/* Author */}
              <div className="flex items-center space-x-4">
                <motion.img
                  src={testimonial.image}
                  alt={testimonial.name}
                  className="w-12 h-12 rounded-full object-cover border-2 border-primary/50"
                  whileHover={{ scale: 1.1 }}
                />
                <div>
                  <div className="font-semibold text-text">{testimonial.name}</div>
                  <div className="text-sm text-textSecondary">
                    {testimonial.role} · {testimonial.company}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
