# Gemini (gemini.google.com) on the messaging template (stock WhatsApp layout), 1:1 parity with Muse.
# Build: pwsh -NoProfile -File tools\build-site.ps1 -Site gemini
@{
    Name        = 'Gemini'
    Template    = 'messaging'
    ScriptName  = 'Gemini'              # commandids become Gemini/...; page.js registers GridCommands.Gemini
    Url         = 'https://gemini.google.com/app'
    Output      = 'Gemini.gridset'
    Logo        = 'logo.png'            # Gemini sparkle, drawn for this project
    ThumbnailBackground = '#FFFFFFFF'
    Include     = @('alert.js', 'headphone.js')  # templates\: chime and banner for new replies; reading into the headphones
    AutoStart   = $true                 # no Start press needed
    StartWait   = 6                     # seconds after opening gemini.google.com before the script loads
    Description = 'Gemini (gemini.google.com) for Grid 3. Built from the Grid 3 WhatsApp grid set layout, 1:1 parity with Muse.'

    # Dark cells to match Gemini's dark mode, at least 4.5:1 text contrast.
    Theme = @{
        Background   = '#181819FF'
        BackColour   = @{ '#FFFFFFFF' = '#2A2A2DFF'; '#EDEEEFFF' = '#2A2A2DFF'; '#2C82C9FF' = '#1F5F99FF'; '#009688FF' = '#00695CFF'; '#25D366FF' = '#00695CFF' }
        BorderColour = @{ '#FFFFFFFF' = '#181819FF'; '#D3D3D3FF' = '#55555AFF'; '#BDBDBDFF' = '#55555AFF'; '#475577FF' = '#7F8FB3FF'; '#2C82C9FF' = '#1F5F99FF' }
        FontColour   = @{ '#000000FF' = '#EDEDEDFF'; '#242424FF' = '#EDEDEDFF'; '#475577FF' = '#DDE3F0FF'; '#009688FF' = '#7FD8CEFF'; '#FFFFFFFF' = '#EDEDEDFF' }
        Styles       = @{
            'Default'            = @{ BackColour = '#181819FF'; FontColour = '#EDEDEDFF' }
            'style 3'            = @{ FontColour = '#EDEDEDFF' }
            'Workspace (import)' = @{ BackColour = '#181819FF' }
        }
    }

    Ignore = @('Home/Show_Chat_List', 'Home/Cancel_Reply_To_Message')
    Extra  = @(
        'Home/Read_Selected_Message_Headphones', 'Home/Preview_Selected_Message_Headphones', 'Home/Summary_Selected_Message_Headphones',
        'Home/Chat_Top_Bottom_Headphones',
        'Options/Read_Headphones', 'Options/Up_Headphones', 'Options/Down_Headphones',
        'Home/Select', 'Home/Select_Headphones', 'Home/Read_Selected_Chat_Name_Headphones',
        'Items/Read_Headphones', 'Items/Read_All_Headphones', 'Items/Open_Headphones', 'Items/Close_Headphones',
        'Panel/Toggle', 'Mode/Toggle_Task_Headphones', 'Tools/Open_Headphones', 'Voice/Dictate_Headphones',
        'Chats/Toggle', 'Chats/Toggle_Headphones', 'Chats/Select',
        'Options/Read', 'Options/Option_1', 'Options/Option_2', 'Options/Option_3',
        'Places/Chat', 'Places/New_Chat', 'Places/New_Chat_Headphones',
        'Places/Agent', 'Places/Agent_Headphones',
        'Places/Search', 'Places/Search_Headphones',
        'Places/Library', 'Places/Library_Headphones',
        'Places/Images', 'Places/Images_Headphones',
        'Places/Scheduled', 'Places/Scheduled_Headphones',
        'Places/Customize', 'Places/Customize_Headphones',
        'Places/Settings', 'Places/Settings_Headphones',
        'Items/Previous', 'Items/Next', 'Items/Read', 'Items/Read_All', 'Items/Open', 'Items/Close', 'Search/Leave'
    )

    # Blank redundant WhatsApp Reply (Home 9,1) so Record sits in prime ScanBlock 1, plus unused WhatsApp More Tools slots.
    Blank = @('More Tools 8,3', 'More Tools 9,3', 'More Tools 8,4', 'More Tools 9,4', 'More Tools 8,5', 'Home 9,1', 'Home 9,3', 'Start 0,5')

    ScanBlocks = @{
        'Keyboard' = @{ '0,3' = 2; '1,3' = 2; '2,3' = 2; '3,3' = 2; '4,3' = 2; '5,3' = 2; '6,3' = 2; '7,3' = 2; '8,3' = 2; '9,3' = 2; '0,4' = 2; '1,4' = 2; '2,4' = 2; '3,4' = 2; '4,4' = 2; '5,4' = 2; '6,4' = 2; '7,4' = 2; '8,4' = 2; '9,4' = 2; '0,5' = 2; '1,5' = 2; '2,5' = 2; '3,5' = 2; '4,5' = 2; '6,5' = 2; '7,5' = 2; '8,5' = 2; '9,5' = 2 }
        'Keyboard - Punctuation' = @{ '0,3' = 2; '1,3' = 2; '2,3' = 2; '3,3' = 2; '4,3' = 2; '5,3' = 2; '6,3' = 2; '7,3' = 2; '8,3' = 2; '9,3' = 2; '0,4' = 3; '1,4' = 3; '2,4' = 3; '3,4' = 3; '4,4' = 3; '5,4' = 3; '6,4' = 3; '7,4' = 3; '8,4' = 3; '9,4' = 3; '0,5' = 4; '1,5' = 4; '2,5' = 4; '3,5' = 4; '4,5' = 4; '6,5' = 4; '7,5' = 4; '8,5' = 4; '9,5' = 4 }
        'More Tools' = @{ '8,0' = 2; '8,1' = 2; '8,2' = 2; '8,3' = 2; '8,4' = 2; '8,5' = 2; '9,0' = 3; '9,1' = 3; '9,2' = 3; '9,3' = 3; '9,4' = 3; '9,5' = 3 }
        # Home: group 1 = messages + options + Select (8,5) + Record (9,1); group 2 = left chat/mode column; group 3 = Back, Rest, More.
        'Home' = @{ '0,1' = 2; '0,2' = 2; '0,3' = 2; '0,4' = 2; '0,5' = 2; '0,0' = 3; '9,0' = 3; '9,5' = 3 }
    }

    Edits = @(
        @{ Grid = 'More Tools'; X = 9; Y = 5; MoveTo = @(0, 0) }
        @{ Grid = 'More Tools'; X = 0; Y = 0; MoveTo = @(9, 5) }
        # Jump to end returns via Jump.Back so it never creates a Back loop on Grid 3's navigation stack.
        @{ Grid = 'More Tools'; X = 8; Y = 0; JumpBack = $true }
        # Make Rest work for switch-only users too (no RequiredFeature=Dwell).
        @{ Grid = 'Home'; X = 9; Y = 0; Commands = @(@{ ID = 'Settings.RestAll'; indicatorenabled = '1'; action = 'Toggle' }) }
        @{ Grid = 'More Tools'; X = 9; Y = 0; Commands = @(@{ ID = 'Settings.RestAll'; indicatorenabled = '1'; action = 'Toggle' }) }
        @{ Grid = 'Home'; X = 8; Y = 0; MoveTo = @(9, 3) }
        @{ Grid = 'Home'; X = 8; Y = 1; Append = @(@{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Preview_Selected_Message_Headphones' },
                                                @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 8; Y = 2; Append = @(@{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Preview_Selected_Message_Headphones' },
                                                @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 0; Y = 1; Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Previous_Chat' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Read_Selected_Chat_Name_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 0; Y = 2; Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Next_Chat' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Read_Selected_Chat_Name_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Keyboard'; X = 4; Y = 5; Audio = 'space' }
        @{ Grid = 'Keyboard - Punctuation'; X = 4; Y = 5; Audio = 'space' }
        @{ Grid = 'Keyboard - Punctuation'; X = 8; Y = 4; Audio = 'enter' }
        @{ Grid = 'Keyboard - Punctuation'; X = 1; Y = 5; Audio = 'left' }
        @{ Grid = 'Keyboard - Punctuation'; X = 2; Y = 5; Audio = 'right' }
        @{ Grid = 'Keyboard'; X = 0; Y = 0; JumpBack = $true; Prepend = @(@{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Search/Leave' }) }
        @{ Grid = 'Keyboard'; X = 9; Y = 1; JumpBack = $true; Prepend = @() }
        @{ Grid = 'Keyboard'; X = 0; Y = 2; Commands = @(@{ ID = 'ComputerControl.Keyboard'; keystring = '{LEFTCONTROL}a{DELETE}' }) }
        @{ Grid = 'Keyboard - Punctuation'; X = 0; Y = 2; Commands = @(@{ ID = 'ComputerControl.Keyboard'; keystring = '{LEFTCONTROL}a{DELETE}' }) }
        @{ Grid = 'Keyboard'; X = 6; Y = 2; Span = @(1, 1) }
        @{ Grid = 'Keyboard - Punctuation'; X = 6; Y = 2; Span = @(1, 1) }
        @{ Grid = 'Keyboard'; X = 4; Y = 5; Append = @(@{ ID = 'Settings.FastTypingDwell' }) }
    )

    Imports = @(
        @{ Source = 'C:\Program Files (x86)\Smartbox\Grid 3\Locale\en-US\gridsets\Accessible Apps\Email.gridset'
           Grids  = @{ 'Email message' = 'Keyboard'; 'Email message tools' = 'Keyboard - Tools'; 'Email message punctuation' = 'Keyboard - Punctuation' }
           Send   = @('Email message confirm')
           Back   = @('Email recipients')
           Return = @('Email message')
           DropCommands = @('Email.*', 'Action.Print', 'Action.UndoClear') }
    )

    Cells = @(
        @{ Grid = 'Home'; X = 0; Y = 0; Caption = 'Back'; Image = '[GRID3X]jump_back.wmf'; Style = 'style 2'
           Commands = @(@{ ID = 'Settings.ChangeGridSet'; gridsetname = 'Fast Talker' }) }
        @{ Grid = 'Home'; X = 0; Y = 3; Caption = 'Top / Bottom'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Chat_Top_Bottom_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 0; Y = 4; Caption = 'Side menu'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Chats/Toggle_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 0; Y = 5; Caption = 'Chat / Task mode'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Mode/Toggle_Task_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Keyboard'; X = 7; Y = 2; Caption = 'Fix'; Style = 'Navigation category style'
           Commands = @(@{ ID = 'Prediction.CorrectionTool' }) }
        # A dot with no space after it, for email and web addresses ("gmail.com"). The "." key is Action.Punctuation,
        # which adds a space. Its room comes from the third prediction, one cell wide here as on the Keyboard.
        # Action.Letter also types it, but then Grid 3 shows "." in place of the caption (seen 2026-12-31).
        @{ Grid = 'Keyboard - Punctuation'; X = 7; Y = 2; Caption = 'Dot, no space'; Style = 'style 22'
           Commands = @(@{ ID = 'ComputerControl.Keyboard'; keystring = '.' }) }
        @{ Grid = 'Home'; X = 8; Y = 0; Caption = 'Read in headphones'; Style = 'style 2'; Image = '[GRID3X]ear.wmf'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Read_Selected_Message_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 9; Y = 1; Caption = 'Record'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Voice/Dictate_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 9; Y = 2; Caption = 'Read options'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Options/Read_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:02.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 8; Y = 4; Caption = 'Previous option'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Options/Up_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'Home'; X = 9; Y = 4; Caption = 'Next option'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Options/Down_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        # Select in ScanBlock 1 right below Previous option so switch users can pick options without leaving group 1.
        @{ Grid = 'Home'; X = 8; Y = 5; Caption = 'Select'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Select_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        # More Tools: every navigation and item cell gives spoken feedback in the headphones.
        @{ Grid = 'More Tools'; X = 0; Y = 1; Caption = 'Prev item'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Items/Previous' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Items/Read_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 0; Y = 2; Caption = 'Next item'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Items/Next' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Items/Read_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 0; Y = 3; Caption = 'Read item'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Items/Read_All_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 0; Y = 4; Caption = 'Open item'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Items/Open_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 0; Y = 5; Caption = 'Close'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Items/Close_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 8; Y = 1; Caption = 'Search'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Places/Search_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' },
                        @{ ID = 'Jump.To'; grid = 'Gemini - Keyboard' }) }
        @{ Grid = 'More Tools'; X = 8; Y = 2; Caption = 'Agent'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Places/Agent_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 8; Y = 3; Caption = 'New chat'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Places/New_Chat_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' },
                        @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Home/Focus_Message_Input' },
                        @{ ID = 'Jump.To'; grid = 'Gemini - Keyboard' }) }
        @{ Grid = 'More Tools'; X = 8; Y = 4; Caption = 'Scheduled'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Places/Scheduled_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 8; Y = 5; Caption = 'Library'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Places/Library_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 9; Y = 3; Caption = 'Settings'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Places/Settings_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
        @{ Grid = 'More Tools'; X = 9; Y = 4; Caption = 'Tools (+)'; Style = 'style 2'
           Commands = @(@{ ID = 'Speech.Stop' }, @{ ID = 'WebBrowser.ExecuteJavaScript'; commandid = 'Gemini/Tools/Open_Headphones' },
                        @{ ID = 'CommandExecution.Wait'; waittime = '00:00:01.0000000'; cancellable = '1' }, @{ ID = 'WebBrowser.NextElement' }) }
    )
}
