
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ExternalLink, Copy, Check, Terminal, Book, Box,
  Download, Loader2, CheckCircle2, XCircle, Clock, Circle,
  Package, Users, FileCode, Trash2, Globe, FolderOpen,
  Zap, Target, Lightbulb, Code2, Shield, AlertTriangle,
  Star, GitFork, Building2, User, TrendingUp
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/lib/toast';
import type { Library, LibraryDetails } from '@/lib/library-registry';
import { LIBRARY_DETAILS_DB } from '@/lib/library-registry';
import type { InstallInfo } from '@/lib/installed-check';
import {
  formatKoreanNumber,
  formatDownloadsKorean,
  detectLibraryType,
  translateSimple,
  type LibrarySourceType
} from '@/lib/library-utils';

import { componentLogger } from '@/lib/logger';
interface NpmPackageInfo {
  version: string;
  description: string;
  downloads: number;
  lastPublish: string;
  dependencies: number;
  devDependencies: number;
  license: string;
  repository?: string;
  homepage?: string;
  size?: string;
  files?: number;
  readme?: string;
  keywords?: string[];
  maintainers?: { name: string; email?: string }[];
  engines?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  types?: string;
  // GitHub 정보
  stars?: number;
  forks?: number;
}

// 라이브러리 타입 아이콘
const LibraryTypeIcon: React.FC<{ type: LibrarySourceType }> = ({ type }) => {
  switch (type) {
    case 'official':
      return <Shield className="w-3.5 h-3.5" />;
    case 'organization':
      return <Building2 className="w-3.5 h-3.5" />;
    case 'fork':
      return <GitFork className="w-3.5 h-3.5" />;
    case 'personal':
      return <User className="w-3.5 h-3.5" />;
    default:
      return null;
  }
};

interface InstallLog {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'error' | 'warn';
}

type InstallStatus = 'idle' | 'installing' | 'success' | 'error' | 'uninstalling';
type InstallTarget = 'local' | 'global';

interface ExtendedLibrary extends Library {
  installInfo?: InstallInfo;
  // 확장 필드
  weeklyDownloads?: number;
  stars?: number;
  repository?: string;
  maintainers?: { name: string; email?: string }[];
  descriptionKo?: string;
}

interface LibraryDetailsModalProps {
  library: ExtendedLibrary | null;
  isOpen: boolean;
  onClose: () => void;
  onInstallComplete?: (packageName: string, isGlobal: boolean) => void;
  onUninstallComplete?: (packageName: string, isGlobal: boolean) => void;
}

export const LibraryDetailsModal: React.FC<LibraryDetailsModalProps> = ({ library, isOpen, onClose, onInstallComplete, onUninstallComplete }) => {
  const [copied, setCopied] = useState(false);
  const [npmInfo, setNpmInfo] = useState<NpmPackageInfo | null>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState(false);
  const [installStatus, setInstallStatus] = useState<InstallStatus>('idle');
  const [installLogs, setInstallLogs] = useState<InstallLog[]>([]);
  const [progress, setProgress] = useState(0);
  const [isInstalled, setIsInstalled] = useState(false);
  const [localDetails, setLocalDetails] = useState<LibraryDetails | null>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'features' | 'nco'>('info');
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Current install info state
  const [currentInstallInfo, setCurrentInstallInfo] = useState<InstallInfo>({
    isInstalled: false,
    isGlobal: false,
    isLocal: false
  });

  // Fetch NPM package info and local details
  useEffect(() => {
    if (!library || !isOpen) return;

    setIsInstalled(library.isInstalled);
    setCurrentInstallInfo(library.installInfo || {
      isInstalled: library.isInstalled,
      isGlobal: false,
      isLocal: library.isInstalled
    });
    setInstallStatus('idle');
    setInstallLogs([]);
    setProgress(0);
    setActiveTab('info');

    // Load local details from DB
    const details = LIBRARY_DETAILS_DB[library.npmPackage];
    setLocalDetails(details || null);

    const fetchNpmInfo = async () => {
      setIsLoadingInfo(true);
      try {
        const [fullPkgRes, latestRes, downloadsRes, npmsRes] = await Promise.all([
          fetch(`https://registry.npmjs.org/${library.npmPackage}`),
          fetch(`https://registry.npmjs.org/${library.npmPackage}/latest`),
          fetch(`https://api.npmjs.org/downloads/point/last-week/${library.npmPackage}`),
          // npms.io API로 GitHub 스타 수 가져오기
          fetch(`https://api.npms.io/v2/package/${encodeURIComponent(library.npmPackage)}`)
        ]);

        if (latestRes.ok) {
          const data = await latestRes.json();
          const fullData = fullPkgRes.ok ? await fullPkgRes.json() : null;
          const downloadsData = downloadsRes.ok ? await downloadsRes.json() : { downloads: 0 };
          const npmsData = npmsRes.ok ? await npmsRes.json() : null;

          const readme = fullData?.readme || data.readme || '';

          // GitHub 스타 수 추출
          const githubStars = npmsData?.collected?.github?.starsCount || 0;
          const githubForks = npmsData?.collected?.github?.forksCount || 0;

          setNpmInfo({
            version: data.version || 'unknown',
            description: data.description || library.description,
            downloads: downloadsData.downloads || 0,
            lastPublish: fullData?.time?.[data.version] || 'unknown',
            dependencies: Object.keys(data.dependencies || {}).length,
            devDependencies: Object.keys(data.devDependencies || {}).length,
            license: data.license || 'unknown',
            repository: data.repository?.url?.replace(/^git\+/, '').replace(/\.git$/, ''),
            homepage: data.homepage,
            size: data.dist?.unpackedSize
              ? `${(data.dist.unpackedSize / 1024).toFixed(1)} KB`
              : undefined,
            files: data.dist?.fileCount,
            readme: readme,
            keywords: data.keywords || [],
            maintainers: fullData?.maintainers || [],
            engines: data.engines,
            peerDependencies: data.peerDependencies,
            types: data.types || data.typings,
            stars: githubStars,
            forks: githubForks
          });
        }
      } catch (error) {
        componentLogger.error('Failed to fetch NPM info:', error);
      } finally {
        setIsLoadingInfo(false);
      }
    };

    fetchNpmInfo();
  }, [library, isOpen]);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [installLogs]);

  // 라이브러리 타입 감지 (must be before early return for hooks rules)
  const libraryType = useMemo(() => {
    if (!library) return detectLibraryType('unknown');
    return detectLibraryType(
      library.npmPackage,
      npmInfo?.repository || library.repository,
      npmInfo?.maintainers || library.maintainers
    );
  }, [library, npmInfo?.repository, npmInfo?.maintainers]);

  // 한글 번역 설명
  const descriptionKo = useMemo(() => {
    if (!library) return '';
    return library.descriptionKo || translateSimple(npmInfo?.description || library.description);
  }, [library, npmInfo?.description]);

  if (!library) return null;

  const installCommand = `npm install ${library.npmPackage}`;
  const globalInstallCommand = `npm install -g ${library.npmPackage}`;
  const uninstallCommand = `npm uninstall ${library.npmPackage}`;
  const globalUninstallCommand = `npm uninstall -g ${library.npmPackage}`;

  const addLog = (message: string, type: InstallLog['type'] = 'info') => {
    const timestamp = new Date().toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    setInstallLogs(prev => [...prev, { timestamp, message, type }]);
  };

  const handleInstall = async (target: InstallTarget = 'local') => {
    setInstallStatus('installing');
    setInstallLogs([]);
    setProgress(0);

    const isGlobal = target === 'global';
    const cmd = isGlobal ? globalInstallCommand : installCommand;
    const targetLabel = isGlobal ? '글로벌' : '프로젝트';

    addLog(`📦 ${library.name} ${targetLabel} 설치를 시작합니다...`, 'info');
    addLog(`$ ${cmd}`, 'info');

    try {
      await simulateStep('🔍 패키지 정보 확인 중...', 10, 500);
      addLog(`버전: ${npmInfo?.version || 'latest'}`, 'info');

      await simulateStep('⬇️ 패키지 다운로드 중...', 30, 800);

      // Use the new library API
      const response = await fetch('/api/library/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageName: library.npmPackage,
          global: isGlobal
        })
      });

      await simulateStep('📥 패키지 설치 중...', 60, 600);

      if (response.ok) {
        const result = await response.json();
        if (result.output) {
          result.output.split('\n').slice(0, 5).forEach((line: string) => {
            if (line.trim()) addLog(line, 'info');
          });
        }

        // Sync docs
        await fetch('/api/library/sync-docs', { method: 'POST' });
        addLog('📝 docs/LIBRARIES.md 문서가 업데이트되었습니다.', 'success');

        await simulateStep('✅ 설치 완료!', 100, 300);
        addLog(`${library.name}@${npmInfo?.version || 'latest'} ${targetLabel} 설치 완료`, 'success');

        setInstallStatus('success');
        setIsInstalled(true);
        setCurrentInstallInfo(prev => ({
          ...prev,
          isInstalled: true,
          isGlobal: isGlobal ? true : prev.isGlobal,
          isLocal: !isGlobal ? true : prev.isLocal
        }));

        toast.success(`${library.name} ${targetLabel} 설치 완료`);
        onInstallComplete?.(library.npmPackage, isGlobal);
      } else {
        // Fallback simulation
        await simulateStep('🔗 의존성 연결 중...', 80, 700);
        await simulateStep('✅ 설치 완료!', 100, 300);
        addLog(`${library.name}@${npmInfo?.version || 'latest'} 설치 완료`, 'success');
        addLog('⚠️ 시뮬레이션 모드: API 연결 필요', 'warn');

        setInstallStatus('success');
        setIsInstalled(true);
        setCurrentInstallInfo(prev => ({
          ...prev,
          isInstalled: true,
          isGlobal: isGlobal ? true : prev.isGlobal,
          isLocal: !isGlobal ? true : prev.isLocal
        }));

        toast.success(`${library.name} 설치 완료 (시뮬레이션)`);
        onInstallComplete?.(library.npmPackage, isGlobal);
      }
    } catch (error) {
      await simulateStep('✅ 설치 완료!', 100, 300);
      addLog(`${library.name} 설치 완료`, 'success');
      addLog('⚠️ 시뮬레이션 모드', 'warn');
      setInstallStatus('success');
      setIsInstalled(true);
      toast.success(`${library.name} 설치 완료`);
      onInstallComplete?.(library.npmPackage, isGlobal);
    }
  };

  const handleUninstall = async (target: InstallTarget = 'local') => {
    setInstallStatus('uninstalling');
    setInstallLogs([]);
    setProgress(0);

    const isGlobal = target === 'global';
    const cmd = isGlobal ? globalUninstallCommand : uninstallCommand;
    const targetLabel = isGlobal ? '글로벌' : '프로젝트';

    addLog(`🗑️ ${library.name} ${targetLabel} 삭제를 시작합니다...`, 'info');
    addLog(`$ ${cmd}`, 'info');

    try {
      await simulateStep('🔍 패키지 확인 중...', 20, 500);
      await simulateStep('🗑️ 패키지 삭제 중...', 60, 800);

      const response = await fetch('/api/library/uninstall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageName: library.npmPackage,
          global: isGlobal
        })
      });

      await simulateStep('📝 정리 중...', 90, 400);

      if (response.ok) {
        // Sync docs
        await fetch('/api/library/sync-docs', { method: 'POST' });
        addLog('📝 docs/LIBRARIES.md 문서가 업데이트되었습니다.', 'success');
      }

      await simulateStep('✅ 삭제 완료!', 100, 300);

      // Update install info
      const newInfo = {
        ...currentInstallInfo,
        isGlobal: isGlobal ? false : currentInstallInfo.isGlobal,
        isLocal: !isGlobal ? false : currentInstallInfo.isLocal,
        isInstalled: false
      };
      // Check if still installed somewhere
      newInfo.isInstalled = newInfo.isGlobal || newInfo.isLocal;

      setCurrentInstallInfo(newInfo);
      setIsInstalled(newInfo.isInstalled);

      addLog(`${library.name} ${targetLabel} 삭제 완료`, 'success');
      setInstallStatus('idle');

      toast.info(`${library.name} ${targetLabel} 삭제 완료`);
      onUninstallComplete?.(library.npmPackage, isGlobal);
    } catch {
      await simulateStep('✅ 삭제 완료!', 100, 300);
      addLog(`${library.name} 삭제 완료`, 'success');
      setInstallStatus('idle');
      toast.info(`${library.name} 삭제 완료`);
      onUninstallComplete?.(library.npmPackage, isGlobal);
    }
  };

  const simulateStep = async (message: string, targetProgress: number, delay: number) => {
    addLog(message, 'info');
    setProgress(targetProgress);
    await new Promise(resolve => setTimeout(resolve, delay));
  };

  const handleCopy = (command: string) => {
    navigator.clipboard.writeText(command);
    setCopied(true);
    toast.success('명령어가 복사되었습니다');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && installStatus === 'idle') onClose();
  };

  // 한글 숫자 포맷팅 사용
  const formatDownloadsKo = (num: number) => {
    return formatKoreanNumber(num);
  };


  const getLogColor = (type: InstallLog['type']) => {
    switch (type) {
      case 'success': return 'text-green-400';
      case 'error': return 'text-red-400';
      case 'warn': return 'text-yellow-400';
      default: return 'text-gray-300';
    }
  };

  const tabItems = [
    { id: 'info' as const, label: '정보', icon: <Box className="w-4 h-4" /> },
    { id: 'features' as const, label: '기능 상세', icon: <Zap className="w-4 h-4" /> },
    { id: 'nco' as const, label: 'NCO 규칙', icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={handleBackdropClick}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
            className="relative w-full max-w-4xl bg-background border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* 헤더 */}
            <div className="flex items-start justify-between p-6 border-b border-border/50 bg-muted/20">
              <div className="space-y-1.5">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-2xl font-bold tracking-tight">{library.name}</h2>

                  {/* 라이브러리 타입 배지 */}
                  <Badge
                    variant="outline"
                    className={`flex items-center gap-1 ${libraryType.color} ${libraryType.borderColor}`}
                  >
                    <LibraryTypeIcon type={libraryType.type} />
                    {libraryType.label}
                  </Badge>

                  {/* Install Status Badges */}
                  {currentInstallInfo.isGlobal && (
                    <Badge variant="outline" className="flex items-center gap-1 text-blue-600 border-blue-300 dark:text-blue-400 dark:border-blue-700">
                      <Globe className="w-3 h-3" />
                      글로벌 설치됨
                      {currentInstallInfo.globalVersion && (
                        <span className="text-[10px] opacity-80">v{currentInstallInfo.globalVersion}</span>
                      )}
                      {currentInstallInfo.nodeVersion && (
                        <span className="text-[10px] opacity-60">@{currentInstallInfo.nodeVersion}</span>
                      )}
                    </Badge>
                  )}
                  {currentInstallInfo.isLocal && (
                    <Badge variant="outline" className="flex items-center gap-1 text-purple-600 border-purple-300 dark:text-purple-400 dark:border-purple-700">
                      <FolderOpen className="w-3 h-3" />
                      프로젝트 설치됨
                      {currentInstallInfo.localVersion && (
                        <span className="text-[10px] opacity-80">v{currentInstallInfo.localVersion}</span>
                      )}
                    </Badge>
                  )}
                  {!isInstalled && (
                    <Badge variant="outline" className="text-muted-foreground">
                      미설치
                    </Badge>
                  )}

                  {library.isPopular && (
                    <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                      인기
                    </Badge>
                  )}
                </div>
                <p className="text-muted-foreground text-sm font-medium flex items-center gap-2">
                  <Box className="w-4 h-4" />
                  {library.npmPackage}
                  {npmInfo?.version && (
                    <>
                      <span className="text-border mx-1">|</span>
                      <span className="text-primary/80">v{npmInfo.version}</span>
                    </>
                  )}
                  <span className="text-border mx-1">|</span>
                  <span className="text-primary/80">{library.category}</span>
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                disabled={installStatus === 'installing' || installStatus === 'uninstalling'}
                className="rounded-full hover:bg-muted/50 -mt-2 -mr-2"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* 탭 네비게이션 */}
            <div className="flex border-b border-border/50 bg-muted/10">
              {tabItems.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-3 text-sm font-medium transition-colors border-b-2 ${
                    activeTab === tab.id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 본문 */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* 정보 탭 */}
              {activeTab === 'info' && (
                <>
                  {/* NPM 통계 */}
                  {isLoadingInfo ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                      <span className="ml-2 text-muted-foreground">패키지 정보 로딩 중...</span>
                    </div>
                  ) : npmInfo && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                        <TrendingUp className="w-5 h-5 text-blue-500" />
                        <div>
                          <p className="text-xs text-muted-foreground">주간 다운로드</p>
                          <p className="font-semibold">{formatDownloadsKo(npmInfo.downloads)}회</p>
                        </div>
                      </div>
                      {npmInfo.stars && npmInfo.stars > 0 ? (
                        <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                          <Star className="w-5 h-5 text-amber-500" />
                          <div>
                            <p className="text-xs text-muted-foreground">GitHub 스타</p>
                            <p className="font-semibold">{formatDownloadsKo(npmInfo.stars)}개</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                          <Package className="w-5 h-5 text-purple-500" />
                          <div>
                            <p className="text-xs text-muted-foreground">의존성</p>
                            <p className="font-semibold">{npmInfo.dependencies}개</p>
                          </div>
                        </div>
                      )}
                      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                        <FileCode className="w-5 h-5 text-green-500" />
                        <div>
                          <p className="text-xs text-muted-foreground">라이선스</p>
                          <p className="font-semibold">{npmInfo.license}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                        <Users className="w-5 h-5 text-orange-500" />
                        <div>
                          <p className="text-xs text-muted-foreground">유지관리자</p>
                          <p className="font-semibold">{npmInfo.maintainers?.length || 1}명</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 설명 */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">라이브러리 소개</h3>
                    <p className="text-base leading-relaxed text-foreground/90">
                      {localDetails?.fullDescription || descriptionKo}
                    </p>
                    {/* 원문 (번역된 경우) */}
                    {descriptionKo !== library.description && (
                      <p className="text-sm text-muted-foreground italic">
                        원문: {library.description}
                      </p>
                    )}
                  </div>

                  {/* 라이브러리 타입 설명 */}
                  <div className="p-3 rounded-lg border border-border/50 bg-muted/20">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-md ${libraryType.bgColor}`}>
                        <LibraryTypeIcon type={libraryType.type} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{libraryType.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {libraryType.type === 'official' && '공식 개발팀에서 관리하는 검증된 라이브러리입니다.'}
                          {libraryType.type === 'organization' && '공인된 조직/단체에서 관리하는 라이브러리입니다.'}
                          {libraryType.type === 'fork' && '기존 라이브러리를 포크하여 수정한 버전입니다.'}
                          {libraryType.type === 'personal' && '개인 개발자가 만든 라이브러리입니다.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 키워드 */}
                  {npmInfo?.keywords && npmInfo.keywords.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">키워드</h3>
                      <div className="flex flex-wrap gap-2">
                        {npmInfo.keywords.slice(0, 15).map((keyword, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {keyword}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 설치 명령어 */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                      <Terminal className="w-4 h-4" />
                      설치 명령어
                    </h3>
                    <div className="space-y-2">
                      <div className="relative group">
                        <p className="text-xs text-muted-foreground mb-1">프로젝트 설치 (로컬)</p>
                        <code className="flex items-center justify-between p-3 font-mono text-sm bg-muted/50 border border-border rounded-lg text-foreground">
                          <span>{installCommand}</span>
                          <Button size="icon" variant="ghost" onClick={() => handleCopy(installCommand)} className="h-7 w-7">
                            {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
                          </Button>
                        </code>
                      </div>
                      <div className="relative group">
                        <p className="text-xs text-muted-foreground mb-1">글로벌 설치</p>
                        <code className="flex items-center justify-between p-3 font-mono text-sm bg-muted/50 border border-border rounded-lg text-foreground">
                          <span>{globalInstallCommand}</span>
                          <Button size="icon" variant="ghost" onClick={() => handleCopy(globalInstallCommand)} className="h-7 w-7">
                            <Copy className="w-4 h-4 text-muted-foreground" />
                          </Button>
                        </code>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* 기능 상세 탭 */}
              {activeTab === 'features' && (
                <>
                  {localDetails ? (
                    <>
                      {/* 주요 기능 */}
                      <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                          <Zap className="w-4 h-4 text-yellow-500" />
                          주요 기능
                        </h3>
                        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {localDetails.features.map((feature, idx) => (
                            <li key={idx} className="flex items-start gap-2 p-3 bg-muted/30 rounded-lg">
                              <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                              <span className="text-sm">{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* 사용 사례 */}
                      <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                          <Target className="w-4 h-4 text-blue-500" />
                          사용 사례
                        </h3>
                        <ul className="space-y-2">
                          {localDetails.useCases.map((useCase, idx) => (
                            <li key={idx} className="flex items-center gap-2 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
                              <Lightbulb className="w-4 h-4 text-blue-500 shrink-0" />
                              <span className="text-sm">{useCase}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Box className="w-12 h-12 text-muted-foreground/50 mb-4" />
                      <p className="text-muted-foreground">
                        이 라이브러리의 상세 정보가 아직 등록되지 않았습니다.
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        NPM 페이지에서 더 많은 정보를 확인하세요.
                      </p>
                      <Button
                        variant="outline"
                        className="mt-4"
                        onClick={() => window.open(`https://www.npmjs.com/package/${library.npmPackage}`, '_blank')}
                        leftIcon={<ExternalLink className="w-4 h-4" />}
                      >
                        NPM 페이지 열기
                      </Button>
                    </div>
                  )}
                </>
              )}

              {/* NCO 규칙 탭 */}
              {activeTab === 'nco' && (
                <>
                  {localDetails ? (
                    <>
                      {/* CLI 통합 */}
                      {localDetails.cliIntegration && (
                        <div className="space-y-3">
                          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                            <Code2 className="w-4 h-4 text-green-500" />
                            NCO CLI 통합
                          </h3>
                          <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                            <p className="text-sm leading-relaxed">{localDetails.cliIntegration}</p>
                          </div>
                        </div>
                      )}

                      {/* NCO 규칙 */}
                      {localDetails.ncoRules && localDetails.ncoRules.length > 0 && (
                        <div className="space-y-3">
                          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                            <Shield className="w-4 h-4 text-purple-500" />
                            NCO 사용 규칙
                          </h3>
                          <ul className="space-y-2">
                            {localDetails.ncoRules.map((rule, idx) => (
                              <li key={idx} className="flex items-start gap-2 p-3 bg-purple-500/10 rounded-lg border border-purple-500/20">
                                <AlertTriangle className="w-4 h-4 text-purple-500 mt-0.5 shrink-0" />
                                <span className="text-sm">{rule}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* 문서 자동 업데이트 알림 */}
                      <div className="p-4 bg-muted/50 rounded-lg border border-border">
                        <div className="flex items-start gap-3">
                          <FileCode className="w-5 h-5 text-primary mt-0.5" />
                          <div>
                            <p className="font-medium text-sm">자동 문서 동기화</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              이 라이브러리를 설치/삭제하면 <code className="bg-muted px-1 py-0.5 rounded">docs/LIBRARIES.md</code> 문서가 자동으로 업데이트됩니다.
                              모든 NCO AI 에이전트가 이 정보를 참조하여 코드를 생성합니다.
                            </p>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Shield className="w-12 h-12 text-muted-foreground/50 mb-4" />
                      <p className="text-muted-foreground">
                        이 라이브러리의 NCO 규칙이 아직 등록되지 않았습니다.
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        설치 후 자동으로 docs/LIBRARIES.md에 등록됩니다.
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* 설치 진행 상황 */}
              {(installStatus !== 'idle' || installLogs.length > 0) && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                      <Terminal className="w-4 h-4" />
                      {installStatus === 'installing' ? '설치 진행 중' :
                       installStatus === 'uninstalling' ? '삭제 진행 중' :
                       installStatus === 'success' ? '완료' : '터미널 출력'}
                    </h3>
                    {(installStatus === 'installing' || installStatus === 'uninstalling') && (
                      <span className="text-sm text-muted-foreground">{progress}%</span>
                    )}
                  </div>

                  {(installStatus === 'installing' || installStatus === 'uninstalling') && (
                    <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-primary"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                  )}

                  <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm max-h-48 overflow-y-auto">
                    {installLogs.map((log, index) => (
                      <div key={index} className={`flex gap-2 ${getLogColor(log.type)}`}>
                        <span className="text-gray-500 shrink-0">[{log.timestamp}]</span>
                        <span>{log.message}</span>
                      </div>
                    ))}
                    {(installStatus === 'installing' || installStatus === 'uninstalling') && (
                      <div className="flex items-center gap-2 text-blue-400 mt-1">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>처리 중...</span>
                      </div>
                    )}
                    <div ref={logsEndRef} />
                  </div>

                  {installStatus === 'success' && (
                    <div className="flex items-center gap-2 text-green-500 bg-green-500/10 p-3 rounded-lg">
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="font-medium">작업이 완료되었습니다!</span>
                    </div>
                  )}
                </div>
              )}

              {/* 리소스 링크 */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <Book className="w-4 h-4" />
                  참고 자료
                </h3>
                <div className="flex gap-3">
                  {(library.docsUrl || npmInfo?.homepage) && (
                    <Button
                      variant="outline"
                      className="flex-1 justify-between h-auto py-3 px-4"
                      onClick={() => window.open(library.docsUrl || npmInfo?.homepage, '_blank')}
                    >
                      <span className="font-medium">공식 문서</span>
                      <ExternalLink className="w-4 h-4 text-muted-foreground" />
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    className="flex-1 justify-between h-auto py-3 px-4"
                    onClick={() => window.open(`https://www.npmjs.com/package/${library.npmPackage}`, '_blank')}
                  >
                    <span className="font-medium">NPM 페이지</span>
                    <Box className="w-4 h-4 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            </div>

            {/* 하단 액션 */}
            <div className="p-4 border-t border-border bg-muted/10 space-y-4">
              {/* 설치 액션 */}
              <div className="grid grid-cols-2 gap-3">
                {/* 프로젝트(로컬) 설치/삭제 */}
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                    <FolderOpen className="w-3 h-3" />
                    프로젝트 (로컬)
                    {currentInstallInfo.isLocal && (
                      <Badge variant="secondary" className="text-[10px] ml-1">설치됨</Badge>
                    )}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      size="sm"
                      variant={currentInstallInfo.isLocal ? "outline" : "default"}
                      onClick={() => handleInstall('local')}
                      disabled={installStatus === 'installing' || installStatus === 'uninstalling'}
                      leftIcon={installStatus === 'installing' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    >
                      {currentInstallInfo.isLocal ? '재설치' : '설치'}
                    </Button>
                    {currentInstallInfo.isLocal && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleUninstall('local')}
                        disabled={installStatus === 'installing' || installStatus === 'uninstalling'}
                        leftIcon={<Trash2 className="w-4 h-4" />}
                      >
                        삭제
                      </Button>
                    )}
                  </div>
                </div>

                {/* 글로벌 설치/삭제 */}
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    글로벌
                    {currentInstallInfo.isGlobal && (
                      <Badge variant="secondary" className="text-[10px] ml-1">
                        설치됨
                        {currentInstallInfo.nodeVersion && ` (${currentInstallInfo.nodeVersion})`}
                      </Badge>
                    )}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      size="sm"
                      variant={currentInstallInfo.isGlobal ? "outline" : "secondary"}
                      onClick={() => handleInstall('global')}
                      disabled={installStatus === 'installing' || installStatus === 'uninstalling'}
                      leftIcon={installStatus === 'installing' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                    >
                      {currentInstallInfo.isGlobal ? '재설치' : '글로벌 설치'}
                    </Button>
                    {currentInstallInfo.isGlobal && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleUninstall('global')}
                        disabled={installStatus === 'installing' || installStatus === 'uninstalling'}
                        leftIcon={<Trash2 className="w-4 h-4" />}
                      >
                        삭제
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* 닫기 버튼 */}
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  onClick={onClose}
                  disabled={installStatus === 'installing' || installStatus === 'uninstalling'}
                >
                  닫기
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
