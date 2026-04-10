import { motion } from 'framer-motion'
import {
  Brain,
  Code,
  Database,
  Bot,
  BarChart3,
  MessageSquare,
  Sparkles,
  Zap,
} from 'lucide-react'

const services = [
  {
    icon: Brain,
    title: 'AI 모델 개발',
    description:
      '머신러닝과 딥러닝 기술을 활용한 맞춤형 AI 모델을 개발합니다. 자연어 처리, 컴퓨터 비전, 예측 분석 등 다양한 분야의 솔루션을 제공합니다.',
    color: 'primary',
  },
  {
    icon: Code,
    title: 'AI 통합 개발',
    description:
      '기존 시스템에 AI 기능을 통합하여 자동화와 효율성을 극대화합니다. RESTful API, 마이크로서비스 아키텍처를 활용한 확장 가능한 솔루션을 구축합니다.',
    color: 'secondary',
  },
  {
    icon: Database,
    title: '데이터 파이프라인',
    description:
      '대규모 데이터를 효율적으로 처리하고 분석할 수 있는 파이프라인을 구축합니다. 실시간 스트리밍부터 배치 처리까지 다양한 요구사항을 지원합니다.',
    color: 'accent',
  },
  {
    icon: Bot,
    title: '챗봇 & 대화형 AI',
    description:
      '고객 서비스와 사용자 경험을 향상시키는 지능형 챗봇을 개발합니다. 자연스러운 대화 흐름과 멀티모달 인터페이스를 지원합니다.',
    color: 'primary',
  },
  {
    icon: BarChart3,
    title: 'AI 분석 & 인사이트',
    description:
      '비즈니스 데이터를 분석하여 가치 있는 인사이트를 제공합니다. 예측 분석, 이상 탐지, 패턴 인식 등을 통해 데이터 기반 의사결정을 지원합니다.',
    color: 'secondary',
  },
  {
    icon: MessageSquare,
    title: '컨설팅 & 전략',
    description:
      'AI 도입 전략 수립부터 실행까지 전 과정을 지원합니다. 기술 트렌드 분석, ROI 평가, 로드맵 설계 등 종합적인 컨설팅 서비스를 제공합니다.',
    color: 'accent',
  },
]

const colorClasses = {
  primary: 'text-primary bg-primary/10 border-primary/20',
  secondary: 'text-secondary bg-secondary/10 border-secondary/20',
  accent: 'text-accent bg-accent/10 border-accent/20',
}

export default function Services() {
  return (
    <section id="services" className="py-24 relative">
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
            <span className="text-sm text-textSecondary">서비스</span>
          </motion.div>
          <h2 className="text-4xl sm:text-5xl font-bold mb-4">
            제공하는 <span className="gradient-text">서비스</span>
          </h2>
          <p className="text-lg text-textSecondary max-w-2xl mx-auto">
            최신 AI 기술로 비즈니스의 모든 영역을 혁신합니다
          </p>
        </motion.div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((service, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              whileHover={{ y: -8, scale: 1.02 }}
              className="glass-effect p-8 rounded-2xl border border-border/50 hover:border-primary/50 transition-all group cursor-pointer"
            >
              <div
                className={`w-14 h-14 rounded-xl ${colorClasses[service.color as keyof typeof colorClasses]} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}
              >
                <service.icon className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold mb-3 group-hover:text-primary transition-colors">
                {service.title}
              </h3>
              <p className="text-textSecondary leading-relaxed">
                {service.description}
              </p>
              <motion.div
                className="mt-6 flex items-center text-primary font-medium"
                initial={{ x: -10, opacity: 0 }}
                whileHover={{ x: 0, opacity: 1 }}
              >
                <span className="text-sm">자세히 알아보기</span>
                <Zap className="w-4 h-4 ml-2" />
              </motion.div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
