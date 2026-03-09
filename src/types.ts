export interface TodoTask {
    id: string;
    text: string;
    completed: boolean;
    fileUri?: string; 
    line?: number;    
    codeSignature?: string; 
    isAutoScanned?: boolean; // NEW: Did the robot find this?
}