import { motion } from 'framer-motion'
import { Heart, Brain, Eye, Baby, Stethoscope, Microscope, Activity, Pill, ArrowRight } from 'lucide-react'
import { useState } from 'react'

const Services = () => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const services = [
    {
      icon: Heart,
      title: '심장내과',
      description: '최신 심장 질환 진단 및 치료를 위한 전문 의료 서비스. 심전도, 심초음파, 심장 CT 등 정밀 검사 가능',
      color: 'from-red-500/20 to-pink-500/20',
      iconColor: 'from-red-500 to-pink-500',
      features: ['심전도 검사', '심초음파', '관상동맥 조영술'],
    },
    {
      icon: Brain,
      title: '신경과',
      description: '뇌졸중, 치매 등 신경계 질환의 전문 진단 및 치료. 최신 뇌영상 진단 장비 보유',
      color: 'from-purple-500/20 to-indigo-500/20',
      iconColor: 'from-purple-500 to-indigo-500',
      features: ['뇌 MRI/CT', '뇌파 검사', '치매 진단'],
    },
    {
      icon: Eye,
      title: '안과',
      description: '정밀 안과 검진 및 레이저 시력 교정 수술. 백내장, 녹내장 등 안구 질환 전문 치료',
      color: 'from-blue-500/20 to-cyan-500/20',
      iconColor: 'from-blue-500 to-cyan-500',
      features: ['LASIK 수술', '백내장 수술', '망막 질환'],
    },
    {
      icon: Baby,
      title: '산부인과',
      description: '산전 관리부터 출산까지 안전한 모자 보건 서비스. 고위험 임신 전문 관리',
      color: 'from-pink-500/20 to-rose-500/20',
      iconColor: 'from-pink-500 to-rose-500',
      features: ['산전 검진', '초음파 검사', '분만 서비스'],
    },
    {
      icon: Stethoscope,
      title: '내과',
      description: '전문 내과 진료 및 만성 질환 관리 프로그램. 당뇨, 고혈압 등 생활습관병 전문',
      color: 'from-green-500/20 to-emerald-500/20',
      iconColor: 'from-green-500 to-emerald-500',
      features: ['만성 질환 관리', '건강검진', '예방 의학'],
    },
    {
      icon: Microscope,
      title: '병리과',
      description: '정밀 검사 및 조직 검사를 통한 정확한 진단. 세포진 검사, 조직병리 검사 전문',
      color: 'from-orange-500/20 to-amber-500/20',
      iconColor: 'from-orange-500 to-amber-500',
      features: ['조직 검사', '세포진 검사', '면역조직화학'],
    },
    {
      icon: Activity,
      title: '정형외과',
      description: '관절, 척추 등 근골격계 질환의 전문 치료. 관절경 수술, 인공관절 치환술 전문',
      color: 'from-teal-500/20 to-green-500/20',
      iconColor: 'from-teal-500 to-green-500',
      features: ['관절경 수술', '척추 수술', '재활 치료'],
    },
    {
      icon: Pill,
      title: '약물 치료',
      description: '개인 맞춤형 약물 처방 및 복약 상담 서비스. 약물 상호작용 검사 및 부작용 관리',
      color: 'from-violet-500/20 to-purple-500/20',
      iconColor: 'from-violet-500 to-purple-500',
      features: ['맞춤 처방', '복약 상담', '약물 모니터링'],
    },
  ]

  return (
    <section id="services" className="py-32 bg-background relative overflow-hidden">
      {/* Enhanced Background Elements */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-full h-full opacity-[0.02]">
          <div className="absolute top-20 left-20 w-96 h-96 bg-primary rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-20 w-[500px] h-[500px] bg-accent rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(158,127,255,0.05),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Enhanced Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.8 }}
          className="text-center mb-20"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-block px-6 py-3 bg-primary/10 rounded-full mb-6 border border-primary/20"
          >
            <span className="text-primary font-bold text-sm uppercase tracking-wider">진료과목</span>
          </motion.div>
          <h2 className="text-5xl md:text-6xl lg:text-7xl font-bold text-text mb-6 leading-tight">
            전문 진료과목
          </h2>
          <p className="text-xl md:text-2xl text-textSecondary max-w-3xl mx-auto leading-relaxed">
            다양한 전문 진료과목으로 환자 맞춤형 의료 서비스를 제공합니다
          </p>
        </motion.div>

        {/* Enhanced Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {services.map((service, index) => (
            <motion.div
              key={service.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ delay: index * 0.05, duration: 0.5 }}
              onHoverStart={() => setHoveredIndex(index)}
              onHoverEnd={() => setHoveredIndex(null)}
              whileHover={{ 
                y: -12, 
                transition: { type: 'spring', stiffness: 300, damping: 20 }
              }}
              className="group relative p-8 bg-surface/60 backdrop-blur-sm rounded-3xl border border-border/50 hover:border-primary/50 transition-all duration-500 cursor-pointer overflow-hidden"
            >
              {/* Animated Gradient Background */}
              <motion.div
                className={`absolute inset-0 bg-gradient-to-br ${service.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
                animate={{
                  scale: hoveredIndex === index ? [1, 1.1, 1] : 1,
                }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              
              {/* Glow Effect */}
              <div className={`absolute inset-0 bg-gradient-to-br ${service.iconColor} opacity-0 group-hover:opacity-20 blur-2xl -z-10 transition-opacity duration-500`} />
              
              <div className="relative z-10">
                {/* Icon with Animation */}
                <motion.div
                  className={`w-16 h-16 bg-gradient-to-br ${service.iconColor} rounded-2xl flex items-center justify-center mb-6 shadow-lg group-hover:shadow-2xl transition-all duration-500`}
                  whileHover={{ 
                    rotate: [0, -10, 10, 0],
                    scale: 1.1
                  }}
                  transition={{ duration: 0.5 }}
                >
                  <service.icon className="w-8 h-8 text-white" />
                </motion.div>

                {/* Title */}
                <h3 className="text-2xl font-bold text-text mb-3 group-hover:text-primary transition-colors duration-300">
                  {service.title}
                </h3>

                {/* Description */}
                <p className="text-textSecondary text-sm leading-relaxed mb-4 line-clamp-3">
                  {service.description}
                </p>

                {/* Features List */}
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ 
                    opacity: hoveredIndex === index ? 1 : 0,
                    height: hoveredIndex === index ? 'auto' : 0
                  }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <ul className="space-y-2 mb-4">
                    {service.features.map((feature) => (
                      <li key={feature} className="flex items-center space-x-2 text-xs text-textSecondary">
                        <div className="w-1.5 h-1.5 bg-primary rounded-full" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>

                {/* CTA Arrow */}
                <motion.div
                  className="flex items-center space-x-2 text-primary font-semibold text-sm mt-4"
                  animate={{
                    x: hoveredIndex === index ? 4 : 0,
                  }}
                  transition={{ duration: 0.3 }}
                >
                  <span>자세히 보기</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Enhanced CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.8, duration: 0.5 }}
          className="text-center mt-16"
        >
          <motion.a
            href="#contact"
            whileHover={{ 
              scale: 1.05,
              boxShadow: '0 20px 40px rgba(158, 127, 255, 0.3)'
            }}
            whileTap={{ scale: 0.95 }}
            className="inline-flex items-center space-x-3 px-10 py-5 bg-gradient-to-r from-primary to-accent text-white rounded-full font-bold text-lg shadow-2xl shadow-primary/40 hover:shadow-primary/60 transition-all"
          >
            <span>전체 진료과목 보기</span>
            <ArrowRight className="w-5 h-5" />
          </motion.a>
        </motion.div>
      </div>
    </section>
  )
}

export default Services
