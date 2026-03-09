// src/codelens.ts
import * as vscode from 'vscode';

export class TodoCodeLensProvider implements vscode.CodeLensProvider {
    
    // This allows us to force VS Code to redraw the buttons if things change
    private _onDidChangeCodeLenses: vscode.EventEmitter<void> = new vscode.EventEmitter<void>();
    public readonly onDidChangeCodeLenses: vscode.Event<void> = this._onDidChangeCodeLenses.event;

    public refresh() {
        this._onDidChangeCodeLenses.fire();
    }

    // VS Code calls this function automatically whenever the user opens a file!
    public provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
        const codeLenses: vscode.CodeLens[] = [];
        const text = document.getText();
        
        // Look for // TODO: or # TODO:
        const regex = /(?:\/\/|#)\s*TODO:\s*(.*)/ig;
        let match;

        // Loop through the file and find every match
        while ((match = regex.exec(text)) !== null) {
            // Find out what line the TODO is on
            const line = document.positionAt(match.index).line;
            const range = new vscode.Range(line, 0, line, 0);

            // Create the magical faint button above the code!
            const lens = new vscode.CodeLens(range, {
                title: "✅ Complete TODO",
                command: "devtodo.completeFromCodeLens", // We will create this command next!
                arguments: [document.uri, line] // Pass the file and line to the command
            });
            
            codeLenses.push(lens);
        }

        return codeLenses;
    }
}