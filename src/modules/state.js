export const state = {
  currentDdl: '',
  currentDiagram: '',
  currentIndexes: '',
  lastAiResponse: '',
  activeStage: 'ddl', // 'ddl' | 'indexes' | 'diagram' | 'ai' | 'query'
  allTableNames: [],
  compare1Type: 'db', // 'db' | 'file'
  compare2Type: 'db', // 'db' | 'file'
  compare1FileData: null,
  compare2FileData: null,
  lastCompareResult: null,
};
