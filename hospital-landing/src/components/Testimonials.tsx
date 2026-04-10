import { motion } from 'framer-motion'
import { Star, Quote } from 'lucide-react'

const Testimonials = () => {
  const testimonials = [
    {
      name: '홍길동',
      role: '환자',
      rating: 5,
      text: '심장 수술을 받았는데 의료진이 정말 친절하고 전문적이었습니다. 덕분에 빠르게 회복할 수 있었어요.',
      image: 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=200',
    },
    {
      name: '김영수',
      role: '환자 가족',
      rating: 5,
      text: '응급실에서 신속하고 정확한 진단으로 가족의 생명을 구해주셨습니다. 정말 감사합니다.',
      image: 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=200',
    },
    {
      name: '이미영',
      role: '환자',
      rating: 5,
      text: '산부인과에서 출산했는데 의료진의 세심한 케어 덕분에 안전하게 아이를 낳을 수 있었습니다.',
      image: 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=200',
    },
  ]

  return (
    <section id="testimonials" className="py-24 bg-surface/30 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(158,127,255,0.1),transparent_50%)] bg-[length:40px_40px]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-block px-4 py-2 bg-primary/10 rounded-full mb-4"
          >
            <span className="text-primary font-semibold">환자 후기</span>
          </motion.div>
          <h2 className="text-4xl md:text-5xl font-bold text-text mb-4">
            환자분들의 소중한 후기
          </h2>
          <p className="text-xl text-textSecondary max-w-2xl mx-auto">
            실제 환자분들이 경험한 진료 서비스를 확인해보세요
          </p>
        </motion.div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={testimonial.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1, duration: 0.5 }}
              whileHover={{ y: -5 }}
              className="relative p-8 bg-background rounded-2xl border border-border hover:border-primary/50 transition-all"
            >
              {/* Quote Icon */}
              <div className="absolute top-6 right-6 text-primary/20">
                <Quote className="w-12 h-12" />
              </div>

              {/* Rating */}
              <div className="flex space-x-1 mb-4">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-warning text-warning" />
                ))}
              </div>

              {/* Text */}
              <p className="text-textSecondary mb-6 leading-relaxed relative z-10">
                "{testimonial.text}"
              </p>

              {/* Author */}
              <div className="flex items-center space-x-4">
                <img
                  src={testimonial.image}
                  alt={testimonial.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
                <div>
                  <div className="font-semibold text-text">{testimonial.name}</div>
                  <div className="text-sm text-textSecondary">{testimonial.role}</div>
                </div>
              </div>

              {/* Gradient Accent */}
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-accent to-secondary rounded-b-2xl" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Testimonials
