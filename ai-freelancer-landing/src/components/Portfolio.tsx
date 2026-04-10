import { motion } from 'framer-motion'
import { ExternalLink, Github, Sparkles, ArrowRight } from 'lucide-react'

const projects = [
  {
    title: '지능형 고객 서비스 챗봇',
    category: 'NLP / 챗봇',
    description:
      '자연어 처리 기술을 활용한 24/7 고객 지원 챗봇 시스템. 고객 만족도 95% 달성 및 응답 시간 80% 단축.',
    image: 'https://images.pexels.com/photos/3861969/pexels-photo-3861969.jpeg?auto=compress&cs=tinysrgb&w=800',
    tags: ['Python', 'TensorFlow', 'NLP', 'API'],
    color: 'primary',
  },
  {
    title: '예측 분석 플랫폼',
    category: '데이터 분석 / ML',
    description:
      '머신러닝 기반 수요 예측 시스템으로 재고 관리 효율성 40% 향상 및 비용 절감 실현.',
    image: 'https://images.pexels.com/photos/590016/pexels-photo-590016.jpeg?auto=compress&cs=tinysrgb&w=800',
    tags: ['Python', 'Scikit-learn', 'Pandas', 'React'],
    color: 'secondary',
  },
  {
    title: '컴퓨터 비전 품질 검사',
    category: 'Computer Vision',
    description:
      '딥러닝 기반 자동 품질 검사 시스템으로 검사 정확도 99.5% 달성 및 인력 비용 60% 절감.',
    image: 'https://images.pexels.com/photos/3861964/pexels-photo-3861964.jpeg?auto=compress&cs=tinysrgb&w=800',
    tags: ['Python', 'PyTorch', 'OpenCV', 'FastAPI'],
    color: 'accent',
  },
  {
    title: '음성 인식 자동화 시스템',
    category: 'Speech Recognition',
    description:
      '음성 명령 인식 및 처리 시스템으로 작업 효율성 50% 향상 및 접근성 개선.',
    image: 'https://images.pexels.com/photos/3861966/pexels-photo-3861966.jpeg?auto=compress&cs=tinysrgb&w=800',
    tags: ['Python', 'Speech Recognition', 'TensorFlow', 'WebRTC'],
    color: 'primary',
  },
  {
    title: '추천 시스템 엔진',
    category: 'Recommendation System',
    description:
      '협업 필터링과 딥러닝을 결합한 개인화 추천 시스템으로 전환율 35% 증가.',
    image: 'https://images.pexels.com/photos/590016/pexels-photo-590016.jpeg?auto=compress&cs=tinysrgb&w=800',
    tags: ['Python', 'TensorFlow', 'Redis', 'Node.js'],
    color: 'secondary',
  },
  {
    title: '실시간 이상 탐지 시스템',
    category: 'Anomaly Detection',
    description:
      '시계열 데이터 분석을 통한 실시간 이상 탐지로 시스템 장애 예방 및 가동률 99.9% 달성.',
    image: 'https://images.pexels.com/photos/3861964/pexels-photo-3861964.jpeg?auto=compress&cs=tinysrgb&w=800',
    tags: ['Python', 'LSTM', 'Kafka', 'Grafana'],
    color: 'accent',
  },
]

const colorClasses = {
  primary: 'bg-primary/10 text-primary border-primary/20',
  secondary: 'bg-secondary/10 text-secondary border-secondary/20',
  accent: 'bg-accent/10 text-accent border-accent/20',
}

export default function Portfolio() {
  return (
    <section id="portfolio" className="py-24 relative bg-surface/30">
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
            <span className="text-sm text-textSecondary">포트폴리오</span>
          </motion.div>
          <h2 className="text-4xl sm:text-5xl font-bold mb-4">
            최근 <span className="gradient-text">프로젝트</span>
          </h2>
          <p className="text-lg text-textSecondary max-w-2xl mx-auto">
            다양한 산업 분야에서 성공적으로 완료한 AI 프로젝트들을 확인해보세요
          </p>
        </motion.div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {projects.map((project, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              whileHover={{ y: -8 }}
              className="group glass-effect rounded-2xl overflow-hidden border border-border/50 hover:border-primary/50 transition-all cursor-pointer"
            >
              {/* Image */}
              <div className="relative h-48 overflow-hidden">
                <motion.img
                  src={project.image}
                  alt={project.title}
                  className="w-full h-full object-cover"
                  whileHover={{ scale: 1.1 }}
                  transition={{ duration: 0.5 }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                <div className="absolute top-4 right-4 flex space-x-2">
                  <motion.div
                    className="w-10 h-10 glass-effect rounded-lg flex items-center justify-center"
                    whileHover={{ scale: 1.1, rotate: 90 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    <ExternalLink className="w-5 h-5 text-text" />
                  </motion.div>
                  <motion.div
                    className="w-10 h-10 glass-effect rounded-lg flex items-center justify-center"
                    whileHover={{ scale: 1.1, rotate: -90 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    <Github className="w-5 h-5 text-text" />
                  </motion.div>
                </div>
                <div className="absolute bottom-4 left-4">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium border ${colorClasses[project.color as keyof typeof colorClasses]}`}
                  >
                    {project.category}
                  </span>
                </div>
              </div>

              {/* Content */}
              <div className="p-6">
                <h3 className="text-xl font-bold mb-2 group-hover:text-primary transition-colors">
                  {project.title}
                </h3>
                <p className="text-textSecondary text-sm mb-4 leading-relaxed">
                  {project.description}
                </p>
                <div className="flex flex-wrap gap-2 mb-4">
                  {project.tags.map((tag, tagIndex) => (
                    <span
                      key={tagIndex}
                      className="px-2 py-1 bg-surface text-textSecondary text-xs rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <motion.div
                  className="flex items-center text-primary font-medium"
                  initial={{ x: -10, opacity: 0 }}
                  whileHover={{ x: 0, opacity: 1 }}
                >
                  <span className="text-sm">프로젝트 상세보기</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </motion.div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
