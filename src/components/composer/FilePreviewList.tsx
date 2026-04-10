import { FilePreviewItem } from './FilePreviewItem';
import { ComposerFile } from './ComposerPanel';
import { theme } from '@/styles/theme';

interface FilePreviewListProps {
  files: ComposerFile[];
  onSelectFile: (fileId: string, selected: boolean) => void;
}

export function FilePreviewList({ files, onSelectFile }: FilePreviewListProps) {
  if (files.length === 0) {
    return (
      <div className={`text-center py-12 ${theme.colors.text.secondary}`}>
        <p>No files to preview</p>
      </div>
    );
  }

  const groupedFiles = {
    create: files.filter(f => f.operation === 'create'),
    modify: files.filter(f => f.operation === 'modify'),
    delete: files.filter(f => f.operation === 'delete'),
  };

  return (
    <div className="space-y-6">
      {groupedFiles.create.length > 0 && (
        <div>
          <h3 className={`text-sm font-semibold ${theme.colors.text.secondary} mb-3 flex items-center gap-2`}>
            <span className="text-green-400">+</span>
            Create ({groupedFiles.create.length})
          </h3>
          <div className="space-y-3">
            {groupedFiles.create.map(file => (
              <FilePreviewItem
                key={file.id}
                file={file}
                onSelect={onSelectFile}
              />
            ))}
          </div>
        </div>
      )}

      {groupedFiles.modify.length > 0 && (
        <div>
          <h3 className={`text-sm font-semibold ${theme.colors.text.secondary} mb-3 flex items-center gap-2`}>
            <span className="text-blue-400">~</span>
            Modify ({groupedFiles.modify.length})
          </h3>
          <div className="space-y-3">
            {groupedFiles.modify.map(file => (
              <FilePreviewItem
                key={file.id}
                file={file}
                onSelect={onSelectFile}
              />
            ))}
          </div>
        </div>
      )}

      {groupedFiles.delete.length > 0 && (
        <div>
          <h3 className={`text-sm font-semibold ${theme.colors.text.secondary} mb-3 flex items-center gap-2`}>
            <span className="text-red-400">-</span>
            Delete ({groupedFiles.delete.length})
          </h3>
          <div className="space-y-3">
            {groupedFiles.delete.map(file => (
              <FilePreviewItem
                key={file.id}
                file={file}
                onSelect={onSelectFile}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
