/* Harbor City. Seeded skyline, projected roadway and traffic. */
const coupe = new Image();
coupe.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iNjAwIiBoZWlnaHQ9IjI2MCIgdmlld0JveD0iMCAwIDYwMCAyNjAiPgogPHRpdGxlPlN0cmVhbSBDb2RlIOKAlCBtaWRuaWdodCBzcHJpbnQ8L3RpdGxlPgogPGRlZnM+CiAgPGxpbmVhckdyYWRpZW50IGlkPSJnb2xkIiB4Mj0iMCIgeTI9IjEiPgogICA8c3RvcCBzdG9wLWNvbG9yPSIjZmZmNzkzIi8+PHN0b3Agb2Zmc2V0PSIuMTQiIHN0b3AtY29sb3I9IiNmZmMxMTYiLz48c3RvcCBvZmZzZXQ9Ii4zNiIgc3RvcC1jb2xvcj0iI2ZmODMwNiIvPjxzdG9wIG9mZnNldD0iLjU4IiBzdG9wLWNvbG9yPSIjZmY1OTA2Ii8+PHN0b3Agb2Zmc2V0PSIuNjgiIHN0b3AtY29sb3I9IiNmZmI4MGEiLz48c3RvcCBvZmZzZXQ9Ii44OCIgc3RvcC1jb2xvcj0iI2U1MzYwOCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzYwMDkzOCIvPgogIDwvbGluZWFyR3JhZGllbnQ+CiAgPGxpbmVhckdyYWRpZW50IGlkPSJnbGFzcyIgeDI9IjAiIHkyPSIxIj4KICAgPHN0b3Agc3RvcC1jb2xvcj0iIzdhNzBmZiIvPjxzdG9wIG9mZnNldD0iLjIiIHN0b3AtY29sb3I9IiMzNzMxOTUiLz48c3RvcCBvZmZzZXQ9Ii42NCIgc3RvcC1jb2xvcj0iIzE5MTgzZiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzA4MDkyNCIvPgogIDwvbGluZWFyR3JhZGllbnQ+CiAgPGxpbmVhckdyYWRpZW50IGlkPSJyaW0iPgogICA8c3RvcCBzdG9wLWNvbG9yPSIjZmY2N2Q1Ii8+PHN0b3Agb2Zmc2V0PSIuMjQiIHN0b3AtY29sb3I9IiNmZjQyNzkiLz48c3RvcCBvZmZzZXQ9Ii40NSIgc3RvcC1jb2xvcj0iIzU3Mzg4NCIvPjxzdG9wIG9mZnNldD0iLjciIHN0b3AtY29sb3I9IiMyNjQxYTEiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiM2M2ZhZmYiLz4KICA8L2xpbmVhckdyYWRpZW50PgogIDxsaW5lYXJHcmFkaWVudCBpZD0iZm9pbCIgeDI9IjAiIHkyPSIxIj4KICAgPHN0b3Agc3RvcC1jb2xvcj0iIzhiYTVmNCIvPjxzdG9wIG9mZnNldD0iLjE2IiBzdG9wLWNvbG9yPSIjNDc0NTkyIi8+PHN0b3Agb2Zmc2V0PSIuMzciIHN0b3AtY29sb3I9IiMxOTE3MzEiLz48c3RvcCBvZmZzZXQ9Ii42NCIgc3RvcC1jb2xvcj0iIzA3MDUyMiIvPjxzdG9wIG9mZnNldD0iLjgxIiBzdG9wLWNvbG9yPSIjNDU0NDc0Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMGQwYTI0Ii8+CiAgPC9saW5lYXJHcmFkaWVudD4KICA8bGluZWFyR3JhZGllbnQgaWQ9InJ1YmJlciI+CiAgIDxzdG9wIHN0b3AtY29sb3I9IiMzMDI3NDkiLz48c3RvcCBvZmZzZXQ9Ii4xIiBzdG9wLWNvbG9yPSIjMTUxNTJhIi8+PHN0b3Agb2Zmc2V0PSIuNjgiIHN0b3AtY29sb3I9IiMwNjA0MTUiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMxNzEwMjMiLz4KICA8L2xpbmVhckdyYWRpZW50PgogIDxsaW5lYXJHcmFkaWVudCBpZD0idGFpbCIgeDI9IjAiIHkyPSIxIj4KICAgPHN0b3Agc3RvcC1jb2xvcj0iIzI3MDgyOCIvPjxzdG9wIG9mZnNldD0iLjE2IiBzdG9wLWNvbG9yPSIjMDcwNTE5Ii8+PHN0b3Agb2Zmc2V0PSIuOCIgc3RvcC1jb2xvcj0iIzE3MGEyMiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzQ4MGQzMiIvPgogIDwvbGluZWFyR3JhZGllbnQ+CiAgPHJhZGlhbEdyYWRpZW50IGlkPSJob3QiPgogICA8c3RvcCBzdG9wLWNvbG9yPSIjZmZmY2RiIi8+PHN0b3Agb2Zmc2V0PSIuMiIgc3RvcC1jb2xvcj0iI2ZmNmQ0YyIvPjxzdG9wIG9mZnNldD0iLjQ1IiBzdG9wLWNvbG9yPSIjZmYwMzJiIi8+PHN0b3Agb2Zmc2V0PSIuNjMiIHN0b3AtY29sb3I9IiNmZjAwM2MiIHN0b3Atb3BhY2l0eT0iLjciLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiNmZjAwNWYiIHN0b3Atb3BhY2l0eT0iMCIvPgogIDwvcmFkaWFsR3JhZGllbnQ+CiAgPHJhZGlhbEdyYWRpZW50IGlkPSJibG9vbSI+CiAgIDxzdG9wIHN0b3AtY29sb3I9IiNmZjAzMjAiIHN0b3Atb3BhY2l0eT0iLjY2Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjZmYwMDdhIiBzdG9wLW9wYWNpdHk9IjAiLz4KICA8L3JhZGlhbEdyYWRpZW50PgogIDxnIGlkPSJ3aGVlbCI+CiAgIDxwYXRoIGQ9Ik0zNSAxNjNMMTIyIDE3M0wxMjYgMjM4UTEyNCAyNTcgMTE3IDI1N0g0M1EzNCAyNTcgMzMgMjQ0WiIgZmlsbD0idXJsKCNydWJiZXIpIiBzdHJva2U9IiMwNTA0MTYiIHN0cm9rZS13aWR0aD0iNCIvPgogICA8cGF0aCBkPSJNNDEgMjQ5TDQwIDE5M001MSAyNTNMNTAgMTk1TTEwMyAyNTVMMTA0IDIwNU0xMTIgMjU0TDExMyAyMDciIHN0cm9rZT0iIzAzMDMxMiIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiAgIDxwYXRoIGQ9Ik01NSAyMjFMNzYgMjM1TDk4IDIyNU01NSAyMzFMNzYgMjQ1TDk4IDIzNU01NSAyNDFMNzYgMjU1TDk4IDI0NSIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMjAxYjM2IiBzdHJva2Utd2lkdGg9IjIiLz4KICAgPHBhdGggZD0iTTM0IDIwOFYyNDdMMzkgMjU0TDM4IDIwN1oiIGZpbGw9ImN1cnJlbnRDb2xvciIgb3BhY2l0eT0iLjY4Ii8+CiAgPC9nPgogIDxnIGlkPSJtaXJyb3IiPgogICA8cGF0aCBkPSJNOTcgODdMNzIgNzJMNjEgNThRMzkgNTEgMTUgNTRRNCA1NSAzIDYwTDkgNzZMNTIgODRMNjEgODBMNzQgOTJaIiBmaWxsPSIjMTAwZDI0IiBzdHJva2U9IiMxMDA2MjUiIHN0cm9rZS13aWR0aD0iNCIvPgogICA8cGF0aCBkPSJNNjEgNjJMNTMgNzNMNyA2NUw1IDU5UTI2IDQ4IDU4IDU5WiIgZmlsbD0iI2ZmYWUwOCIvPgogICA8cGF0aCBkPSJNNCA2MFEyNCA0NiA1NyA1OUwyMyA1Nkw3IDYzTDEwIDc0WiIgZmlsbD0iY3VycmVudENvbG9yIi8+CiAgIDxwYXRoIGQ9Ik0xNSA1OEwzMCA1NUw0NyA1OFoiIGZpbGw9IiNmZmYzYWMiLz4KICAgPHBhdGggZD0iTTEyIDc2TDggNjdMNDcgNzdaIiBmaWxsPSIjNjczODZhIi8+CiAgPC9nPgogIDxnIGlkPSJwaWxsYXIiPgogICA8cGF0aCBkPSJNNzcgOTBMMTMyIDM0TDE2MyAyNEwxMzMgNzhaIiBmaWxsPSIjMDkwOTI0Ii8+CiAgIDxwYXRoIGQ9Ik05MCA3OUwxMzIgMzdMMTE2IDcwTDExNyA3NFoiIGZpbGw9IiMzNjM0NjAiLz4KICAgPHBhdGggZD0iTTkxIDc2TDEzNSAzMUwxNTkgMjNMMTQ1IDM0TDEyOSA0MFoiIGZpbGw9ImN1cnJlbnRDb2xvciIvPgogICA8cGF0aCBkPSJNNzkgODdMMTE3IDY4UTE0OSAyMCAxNzYgMTFMMTkwIDEyTDE0MCA3NVoiIGZpbGw9IiNmZjgyMDYiLz4KICAgPHBhdGggZD0iTTEwMSA4MEwxMjcgNjBRMTUxIDIyIDE3MyAxNEwxODggMTJMMTU2IDM1TDEzMiA3NloiIGZpbGw9IiNmZmNlMTIiLz4KICAgPHBhdGggZD0iTTEwOCA3MkwxMzUgNDZMMTU2IDI1TDE2NSAyMkwxNDMgNDNMMTMzIDU5WiIgZmlsbD0iI2ZmZjVhYyIvPgogIDwvZz4KICA8ZyBpZD0iYnJhY2tldCI+CiAgIDxwYXRoIGQ9Ik0xMTUgOThMMTM5IDY3TDE1MiA2OEwxNDQgOTNMMTYxIDk3WiIgZmlsbD0iIzIzMGMyYiIvPgogICA8cGF0aCBkPSJNMTI2IDk0TDE0MiA3MEwxMzUgOTJaIiBmaWxsPSJjdXJyZW50Q29sb3IiLz4KICAgPHBhdGggZD0iTTEzOCA5NUwxNTAgNzBMMTQzIDk2WiIgZmlsbD0iIzA4MDgxYyIvPgogIDwvZz4KICA8ZyBpZD0id2luZ3RpcCI+CiAgIDxwYXRoIGQ9Ik01OSA0OUw4MyA1MUw4MiA3NEw2NiA3OUw1NyA1NVoiIGZpbGw9IiMwZTBiMjIiIHN0cm9rZT0iIzA3MDQxYiIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgIDxwYXRoIGQ9Ik01NyA0OEw3NyA0OUw3MSA1MUw2MCA1Mkw2NiA3NUw2MSA2OVoiIGZpbGw9ImN1cnJlbnRDb2xvciIvPgogICA8cGF0aCBkPSJNNjUgNTNMNzkgNTJMNzggNzFMNzEgNzNaIiBmaWxsPSIjMzkzMDY0Ii8+CiAgIDxwYXRoIGQ9Ik02NyA1NUg3N1Y1OUg2OVoiIGZpbGw9IiNlZGYzZmYiLz4KICA8L2c+CiAgPGcgaWQ9ImhhdW5jaCI+CiAgIDxwYXRoIGQ9Ik04MCA4M0w2MiA4N0w0NCAxMDFMMjYgMTM3TDI3IDE4M0w0MCAyMTFMNjggMjE0TDYwIDE5MUw2OSAxNjJMNTAgMTEzWiIgZmlsbD0iI2FkMjIzMCIvPgogICA8cGF0aCBkPSJNNzkgODVMNDMgMTA1TDI4IDEzNkwzMCAxNjNMNTIgMTY5TDY3IDE2MEw1MiAxMjlMNTMgMTA5WiIgZmlsbD0iI2ZmN2UwOCIvPgogICA8cGF0aCBkPSJNNDkgMTA5TDMwIDE0MUwyOSAxNjNMNDUgMTY2TDQxIDE1NFoiIGZpbGw9IiNmZmNlMTEiLz4KICAgPHBhdGggZD0iTTgyIDgxTDYxIDg4TDM4IDExMEwyOSAxMzJMNDUgMTEzTDYxIDEwMUwxMDAgOTJaIiBmaWxsPSIjZmZkYzI2Ii8+CiAgIDxwYXRoIGQ9Ik01NCAxMDFMNjkgODlMOTUgODRMODggOTBaIiBmaWxsPSIjZmZmYmIxIi8+CiAgIDxwYXRoIGQ9Ik04NyA4MEw1OSA4NkwzOCAxMDZMMjQgMTM1TDI0IDE4MkwzNSAyMDdMMzEgMTc2TDI4IDEzN0w0MiAxMTBMNjIgOTBaIiBmaWxsPSJjdXJyZW50Q29sb3IiLz4KICAgPHBhdGggZD0iTTMwIDE4MkwzMiAxNjVMNzIgMTY2TDkxIDE3Nkw1NSAxNjlMNDMgMTcxWiIgZmlsbD0iI2ZmYmIxNiIvPgogICA8cGF0aCBkPSJNMjkgMTg1TDM1IDIwNEw5MCAyMTdMNzEgMTk5TDUwIDE3OFoiIGZpbGw9IiMzMzExMzkiLz4KICAgPHBhdGggZD0iTTM4IDE4Mkw2NiAxODhMODMgMjA0TDQyIDE5NloiIGZpbGw9IiMwOTA3MjAiLz4KICAgPHBhdGggZD0iTTQwIDE4Nkw2NiAxOTFNNDIgMTkzTDczIDE5OSIgc3Ryb2tlPSIjNjI1MDgxIiBzdHJva2Utd2lkdGg9IjIiLz4KICAgPHBhdGggZD0iTTUxIDE3M0w4NSAxNzZMOTYgMTgyTDU4IDE4MFoiIGZpbGw9IiNmZjFiMmMiIHN0cm9rZT0iIzg4MTcyYyIgc3Ryb2tlLXdpZHRoPSIyIi8+CiAgIDxwYXRoIGQ9Ik01NyAxNzVMODQgMTc4TDg4IDE4MEw1OSAxNzdaIiBmaWxsPSIjZmZmMGEzIi8+CiAgIDxwYXRoIGQ9Ik0zMyAyMDNMODAgMjEzTDk1IDIyNUw0NyAyMTdaIiBmaWxsPSIjODMyMzRhIi8+CiAgIDxwYXRoIGQ9Ik0zMyAyMDFMNzIgMjExTDgxIDIxNkw0NCAyMTFaIiBmaWxsPSJjdXJyZW50Q29sb3IiLz4KICAgPHBhdGggZD0iTTQwIDIxMkw5NSAyMjJMMTAwIDIyOUw0NSAyMjBaIiBmaWxsPSIjMDgwNzIzIi8+CiAgIDxwYXRoIGQ9Ik01NiAxMDhMOTUgMTAzTDIwNSAxMDRMMTkzIDEwOUw2MiAxMTNMNzcgMTU4TDk0IDE2Mkw2MiAxNTlaIiBmaWxsPSIjZGIzNTEzIi8+CiAgPC9nPgogIDxnIGlkPSJsYW1wIj4KICAgPGNpcmNsZSByPSIyNiIgZmlsbD0iIzA0MDQxOCIvPgogICA8Y2lyY2xlIHI9IjIzIiBmaWxsPSIjNjkwMDI3IiBzdHJva2U9IiNiZjEyM2MiIHN0cm9rZS13aWR0aD0iMiIvPgogICA8Y2lyY2xlIHI9IjM5IiBmaWxsPSJ1cmwoI2hvdCkiLz4KICAgPGNpcmNsZSByPSIxNyIgZmlsbD0iI2ZmMTUzNSIgc3Ryb2tlPSIjZmY3OTU5IiBzdHJva2Utd2lkdGg9IjciLz4KICAgPGNpcmNsZSByPSIxNyIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmMGI1IiBzdHJva2Utd2lkdGg9IjMuOCIvPgogICA8Y2lyY2xlIHI9IjEwLjgiIGZpbGw9IiNhNDAwMmMiLz4KICAgPGNpcmNsZSByPSI3LjciIGZpbGw9IiNmYzExNDAiLz4KICAgPHBhdGggZD0iTS04LTNRMC0xMyA4LTNMMy0ySC01WiIgZmlsbD0iI2ZmYWU5NiIvPgogICA8cGF0aCBkPSJNLTE2LTE2US00LTI1IDEyLTE5TDktMTZRLTEtMjAtMTYtMTYiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIuNyIvPgogIDwvZz4KICA8ZyBpZD0ibGlnaHRzIj4KICAgPHBhdGggZD0iTTYyIDExNEwxMDcgMTEwSDE5N0wyMDYgMTE5TDE5NSAxNTRMMTgwIDE1OUw3OSAxNTZaIiBmaWxsPSIjNTAwNjIyIi8+CiAgIDxwYXRoIGQ9Ik02NCAxMTZMOTkgMTEzSDE5MEwxOTYgMTE5TDE5MCAxNTBMMTgwIDE1NUg4MVoiIGZpbGw9IiMwYzA0MWIiLz4KICAgPHBhdGggZD0iTTIwOCAxMjFIMjMyTDIyOCAxMzFIMjA1WiIgZmlsbD0iI2I2YzZmNyIvPgogICA8cGF0aCBkPSJNMjA4IDEyMkgyMzBMMjI4IDEyNkgyMDZaIiBmaWxsPSIjZjlmZWZmIi8+CiAgIDxwYXRoIGQ9Ik0yMDUgMTM2SDIyOEwyMjYgMTQySDIwNFoiIGZpbGw9IiNmYTcwMjIiLz4KICAgPHBhdGggZD0iTTIwMyAxNDdIMjI1TDIyMyAxNTFIMjAxWiIgZmlsbD0iIzg3MjA0MCIvPgogICA8ZWxsaXBzZSBjeD0iMTM1IiBjeT0iMTM1IiByeD0iMTEyIiByeT0iNDkiIGZpbGw9InVybCgjYmxvb20pIi8+CiAgIDx1c2UgeGxpbms6aHJlZj0iI2xhbXAiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDEwNSAxMzQpIi8+CiAgIDx1c2UgeGxpbms6aHJlZj0iI2xhbXAiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDE2NCAxMzQpIHNjYWxlKC45NCkiLz4KICA8L2c+CiAgPGcgaWQ9InBpcGUiPgogICA8cGF0aCBkPSJNNzQgMjE0UTgwIDE5NiAxMDggMTk1TDE3MyAxOThMMTYwIDIzMEwxMDYgMjM0WiIgZmlsbD0iIzBiMDkxZiIvPgogICA8cGF0aCBkPSJNODQgMjExTDk4IDIwMUwxNDUgMTk2TDE2NCAyMDJMMTU0IDIyNEwxMTUgMjM4TDg4IDIzMFoiIGZpbGw9IiMyZjIyNDQiLz4KICAgPGVsbGlwc2UgY3g9IjExNyIgY3k9IjIyMCIgcng9IjMyIiByeT0iMjAiIGZpbGw9InVybCgjZm9pbCkiIHN0cm9rZT0iIzA4MDYxYSIgc3Ryb2tlLXdpZHRoPSIzIi8+CiAgIDxlbGxpcHNlIGN4PSIxMTciIGN5PSIyMjIiIHJ4PSIyNyIgcnk9IjE2IiBmaWxsPSIjMDUwNDE5IiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIi8+CiAgIDxlbGxpcHNlIGN4PSIxMTciIGN5PSIyMjAiIHJ4PSIyMSIgcnk9IjExIiBmaWxsPSIjMDEwMTBiIi8+CiAgIDxwYXRoIGQ9Ik05NCAyMTFRMTE1IDE5NSAxNDIgMjExUTExNiAyMDEgOTQgMjExIiBmaWxsPSIjZjRmYWZmIi8+CiAgIDxwYXRoIGQ9Ik05OCAyMjhRMTE4IDI0MSAxMzYgMjI3TDEzNiAyMzBRMTE4IDI0MiA5OCAyMjgiIGZpbGw9IiM3MzZkYmUiLz4KICAgPHBhdGggZD0iTTE2MyAyMTVMMTcxIDI0MEwxNzkgMjQyTDE4NCAyMTNMMjEwIDIxNkwyMTUgMjQ0TDIyMiAyNDVMMjMwIDIxNkwyNTYgMjE3TDI2MSAyNDVMMjY5IDI0NUwyNzUgMjE2VjIwOUgxNTNaIiBmaWxsPSIjMDgwNjFiIi8+CiAgIDxwYXRoIGQ9Ik0xNjMgMjE1TDE3MiAyNDBMMTc0IDI0MEwxNjggMjE2TTIxMSAyMTZMMjE2IDI0M0wyMTggMjQzTDIxNiAyMTZNMjU1IDIxNkwyNjEgMjQ0TDI2NCAyNDRMMjYxIDIxNiIgZmlsbD0iIzUyNDA3NyIvPgogIDwvZz4KIDwvZGVmcz4KIDxnIGNvbG9yPSIjZmY1MWM1Ij4KICA8dXNlIHhsaW5rOmhyZWY9IiN3aGVlbCIvPjx1c2UgeGxpbms6aHJlZj0iI21pcnJvciIvPgogPC9nPgogPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoNjAwIDApIHNjYWxlKC0xIDEpIiBjb2xvcj0iIzY0ZmFmZiI+CiAgPHVzZSB4bGluazpocmVmPSIjd2hlZWwiLz48dXNlIHhsaW5rOmhyZWY9IiNtaXJyb3IiLz4KIDwvZz4KIDxwYXRoIGQ9Ik03MiA5N0wxNDQgMzBRMTU2IDggMTkyIDVRMzAwLTMgNDA4IDVRNDQ0IDggNDU2IDMwTDUyOCA5N1oiIGZpbGw9IiNmZmJhMGIiIHN0cm9rZT0iIzBkMDYxZiIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiA8cGF0aCBkPSJNMTU1IDIzUTE2NyA3IDE5MyA2UTMwMC0yIDQwNyA2UTQzMyA3IDQ0NSAyM0w0MTAgMTZIMTkwWiIgZmlsbD0iI2ZmZTgzOCIvPgogPHBhdGggZD0iTTE2NyAxNFExODctMSAzMzMgNEwyMDcgOUwxOTEgMTJaIiBmaWxsPSIjZmZmY2NhIi8+CiA8cGF0aCBkPSJNMzcyIDVMNDE2IDhMNDM4IDE3TDQxMSAxM1oiIGZpbGw9IiNmOGZmZjciLz4KIDx1c2UgeGxpbms6aHJlZj0iI3BpbGxhciIgY29sb3I9IiNmZjU3Y2MiLz4KIDx1c2UgeGxpbms6aHJlZj0iI3BpbGxhciIgY29sb3I9IiM4NGZjZmYiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDYwMCAwKSBzY2FsZSgtMSAxKSIvPgogPHBhdGggZD0iTTExNyA4MUwxNjIgMzBRMTcxIDE3IDE5NCAxNVEzMDAgOSA0MDYgMTVRNDI5IDE3IDQzOCAzMEw0ODMgODFaIiBmaWxsPSIjMDcwNzFjIiBzdHJva2U9IiNiNTM5MTkiIHN0cm9rZS13aWR0aD0iMi41Ii8+CiA8cGF0aCBkPSJNMTMwIDc3TDE3MSAzMVExNzkgMjEgMTkzIDIwUTMwMCAxMyA0MDcgMjBRNDIxIDIxIDQyOSAzMUw0NzAgNzdaIiBmaWxsPSJ1cmwoI2dsYXNzKSIvPgogPHBhdGggZD0iTTE1MCA1N0wxNzMgMzBRMTgyIDIwIDIwOSAyMEwxODUgNTdaTTE5NiA1NEwyMjAgMjBIMjMxTDIwNyA1NFoiIGZpbGw9IiNmZTZmYjEiIG9wYWNpdHk9Ii40MiIvPgogPHBhdGggZD0iTTI5MCAxOEw0MTIgMjJMNDI5IDM0TDI5NyAyNkwyNTcgMTlaIiBmaWxsPSIjYTJjM2ZmIiBvcGFjaXR5PSIuNDgiLz4KIDxwYXRoIGQ9Ik0zODAgMTlMNDE0IDIzTDQ0OSA1NUw0MjQgNTVaIiBmaWxsPSIjNGRlYmZmIiBvcGFjaXR5PSIuNjUiLz4KIDxwYXRoIGQ9Ik0xODYgNDhMMTkxIDM4SDIyNUwyMzIgNDlMMjM4IDY4SDE3NlpNNDE0IDQ4TDQwOSAzOEgzNzVMMzY4IDQ5TDM2MiA2OEg0MjRaIiBmaWxsPSIjMGMwOTI1IiBvcGFjaXR5PSIuODIiLz4KIDxwYXRoIGQ9Ik0xNzIgMzFRMzAwIDI1IDQyOCAzMU0xNjMgNDFRMzAwIDM1IDQzNyA0MU0xNTUgNTFRMzAwIDQ1IDQ0NSA1MSIgc3Ryb2tlPSIjYWNjN2ZmIiBzdHJva2Utb3BhY2l0eT0iLjIxIiBzdHJva2Utd2lkdGg9IjEuNiIgZmlsbD0ibm9uZSIvPgogPHBhdGggZD0iTTIzIDEzNkwzNyAxMDZMNTkgODZMMTI4IDc1UTMwMCA4MSA0NzIgNzVMNTQxIDg2TDU2MyAxMDZMNTc3IDEzNlYxODJMNTY3IDIwN0w1NTAgMjE5TDQ3MyAyMjdMNDM3IDIzOUwzNjMgMjQySDIzN0wxNjMgMjM5TDEyNyAyMjdMNTAgMjE5TDMzIDIwN0wyMyAxODJaIiBmaWxsPSJ1cmwoI2dvbGQpIiBzdHJva2U9IiMwODA1MWIiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgogPHBhdGggZD0iTTgxIDkyTDEzMiA3M1EzMDAgNzkgNDY4IDczTDUxOSA5Mkw0OTMgOTZIMTA3WiIgZmlsbD0iI2ZmYjIxYSIvPgogPHBhdGggZD0iTTk1IDg1TDE0MyA3Nkw0NTQgNzdMNTA0IDg1TDQyMSA4M0wxNzQgODRaIiBmaWxsPSIjZWM0NjA4Ii8+CiA8cGF0aCBkPSJNODMgMTAxTDEwNiA5NUg0OTRMNTE3IDEwMUw0NzIgMTA1SDEyOFoiIGZpbGw9IiNmZmU2MjciLz4KIDxwYXRoIGQ9Ik03MSAxMDRMMTAwIDk4TDI5MSA5OUwyNjMgMTAyTDExMiAxMDRaTTQ0NiA5OUw0OTMgOThMNTEyIDEwM1oiIGZpbGw9IiNmZmZhYjYiLz4KIDxwYXRoIGQ9Ik0xMDEgOTdMMTU3IDkxSDQ0M0w0OTkgOTdMNDE3IDk1SDE4M1oiIGZpbGw9IiM3ZTFjMjQiLz4KIDx1c2UgeGxpbms6aHJlZj0iI2hhdW5jaCIgY29sb3I9IiNmZjVmY2QiLz4KIDx1c2UgeGxpbms6aHJlZj0iI2hhdW5jaCIgY29sb3I9IiM2MGZjZmYiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDYwMCAwKSBzY2FsZSgtMSAxKSIvPgogPHBhdGggZD0iTTU1IDExNEw3NSAxMDlMMTcyIDEwN0g0MjhMNTI1IDEwOUw1NDUgMTE0TDUzMSAxNTVMNTA3IDE2MUwzOTcgMTY2SDIwM0w5MyAxNjFMNjkgMTU1WiIgZmlsbD0idXJsKCN0YWlsKSIgc3Ryb2tlPSIjN2ExNDJhIiBzdHJva2Utd2lkdGg9IjQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KIDxwYXRoIGQ9Ik02NiAxMTVMMTE5IDExMEgyMjdMMjM3IDExNEwzNjIgMTE0TDM3MyAxMTBMNDgxIDExMEw1MzQgMTE1IiBzdHJva2U9InVybCgjcmltKSIgc3Ryb2tlLXdpZHRoPSIyLjgiIGZpbGw9Im5vbmUiLz4KIDx1c2UgeGxpbms6aHJlZj0iI2xpZ2h0cyIvPgogPHVzZSB4bGluazpocmVmPSIjbGlnaHRzIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg2MDAgMCkgc2NhbGUoLTEgMSkiLz4KIDxwYXRoIGQ9Ik0yMzcgMTE2TDI1MCAxMTFIMzUwTDM2MyAxMTZMMzcwIDE1OEgyMzBaIiBmaWxsPSIjMDgwNjFkIiBzdHJva2U9IiM0ODE2MmQiIHN0cm9rZS13aWR0aD0iMiIvPgogPHBhdGggZD0iTTI1OCAxMTRIMzQyTDM1MSAxMThIMjQ5WiIgZmlsbD0iI2FiYWFmNCIvPgogPHJlY3QgeD0iMjQ5IiB5PSIxMjAiIHdpZHRoPSIxMDIiIGhlaWdodD0iMzYiIHJ4PSI0IiBmaWxsPSIjZjRlZmZmIiBzdHJva2U9IiM2NzY2OWEiIHN0cm9rZS13aWR0aD0iMiIvPgogPHBhdGggZD0iTTI1MSAxMjRIMzQ5VjEzMkwyNTEgMTI3WiIgZmlsbD0iI2M0YzBlYSIvPgogPHBhdGggYXJpYS1sYWJlbD0iU1RSRUFNIiBkPSJNMjY5IDEyOWgtOHY5aDh2OWgtOG0xMi0xOGgxMW0tNS41IDB2MThtMTEgMHYtMThoOHY5aC04bDkgOW0xMy0xOGgtOHYxOGg4bS04LTloN201IDkgNC0xOGgzbDQgMThtLTktNmg3bTYgNnYtMThsNSAxMCA1LTEwdjE4IiBzdHJva2U9IiMxMzBkMzMiIGZpbGw9Im5vbmUiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlLWxpbmVjYXA9InNxdWFyZSIvPgogPGcgZmlsbD0iIzViNTQ3ZiI+PGNpcmNsZSBjeD0iMjU1IiBjeT0iMTM4IiByPSIyIi8+PGNpcmNsZSBjeD0iMzQ1IiBjeT0iMTM4IiByPSIyIi8+PC9nPgogPHBhdGggZD0iTTY5IDE2MEwxODcgMTY3SDQxM0w1MzEgMTYwTDUwNCAxNjdMMzk3IDE3MkgyMDNMOTYgMTY3WiIgZmlsbD0iI2ZmZjE3MSIvPgogPHBhdGggZD0iTTgzIDE2OUwxNzkgMTc5SDQyMUw1MTcgMTY5TDQ1MyAxODhMMzgzIDE5MUgyMTdMMTQ3IDE4OFoiIGZpbGw9IiNmZjk0MDciLz4KIDxwYXRoIGQ9Ik00NCAxNzFMMTcxIDE3OUgyMjdMMjA0IDE4MkwxNDQgMTgxWk00NjAgMTc4TDU1NSAxNjlMNDkyIDE3OFoiIGZpbGw9IiNmZmRjNTUiLz4KIDxwYXRoIGQ9Ik0xMDAgMTkwTDIxOCAxOTZIMzgyTDUwMCAxOTBMNDYzIDIwN0w0MTUgMjIyTDE4NSAyMjJMMTM3IDIwN1oiIGZpbGw9IiM5NDFkMmMiLz4KIDxwYXRoIGQ9Ik04NiAyMTZMMTQ0IDE5OEwyMDUgMjAxSDM5NUw0NTYgMTk4TDUxNCAyMTZMNDQ4IDI0MEwzNjkgMjQ1SDIzMUwxNTIgMjQwWiIgZmlsbD0iIzEwMGMyNCIvPgogPHBhdGggZD0iTTExNSAyMDNMMTY3IDIwMEwyMTMgMjA2SDM4N0w0MzMgMjAwTDQ4NSAyMDNMNDUxIDIwOEw0MjIgMjE3TDM3NSAyMjVIMjI1TDE3OCAyMTdMMTQ5IDIwOFoiIGZpbGw9InVybCgjZm9pbCkiLz4KIDxwYXRoIGQ9Ik0xNjMgMjA2TDIyNyAyMTRIMzczTDQzNyAyMDZMNDE3IDIyM0wzNzkgMjMxSDIyMUwxODMgMjIzWiIgZmlsbD0iIzIzMTgzZSIvPgogPHBhdGggZD0iTTE3OCAyMzVMMjM3IDIzOUgzNjNMNDIyIDIzNUwzOTcgMjQwSDIwM1oiIGZpbGw9InVybCgjcmltKSIvPgogPHVzZSB4bGluazpocmVmPSIjcGlwZSIgY29sb3I9IiNmZjUyYTciLz4KIDx1c2UgeGxpbms6aHJlZj0iI3BpcGUiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDYwMCAwKSBzY2FsZSgtMSAxKSIgY29sb3I9IiM3MGRiZmYiLz4KIDx1c2UgeGxpbms6aHJlZj0iI2JyYWNrZXQiIGNvbG9yPSIjZmY3NWMyIi8+CiA8dXNlIHhsaW5rOmhyZWY9IiNicmFja2V0IiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg2MDAgMCkgc2NhbGUoLTEgMSkiIGNvbG9yPSIjNjRmYWZmIi8+CiA8cGF0aCBkPSJNNzAgNTNRMzAwIDQ4IDUzMCA1M0w1MzQgNjlMNDY4IDczTDEzMiA3M0w2NiA2OVoiIGZpbGw9IiMwNzA1MWMiIHN0cm9rZT0iIzA3MDQxNyIgc3Ryb2tlLXdpZHRoPSIzIi8+CiA8cGF0aCBkPSJNNzIgNTNRMzAwIDQ4IDUyOCA1M1Y2NEw0MzYgNjdIMTY0TDcyIDY0WiIgZmlsbD0idXJsKCNmb2lsKSIvPgogPHBhdGggZD0iTTcyIDUzUTMwMCA0OCA1MjggNTNMNTI0IDU2TDM5MiA1NEgyMDhMNzYgNTZaIiBmaWxsPSJ1cmwoI3JpbSkiLz4KIDxwYXRoIGQ9Ik03OCA2NEwyMDQgNjhMMTE1IDY4Wk01MjIgNjRMMzk2IDY4TDQ4NSA2OFoiIGZpbGw9IiM4ODgyYzMiLz4KIDxwYXRoIGQ9Ik0yNTQgNjVIMzQ2TDM0MiA3MEgyNThaIiBmaWxsPSIjZmYxMjNkIi8+CiA8cGF0aCBkPSJNMjYxIDY2SDMzOSIgc3Ryb2tlPSIjZmZiMDkzIiBzdHJva2Utd2lkdGg9IjIiLz4KIDx1c2UgeGxpbms6aHJlZj0iI3dpbmd0aXAiIGNvbG9yPSIjZmY1NGNiIi8+CiA8dXNlIHhsaW5rOmhyZWY9IiN3aW5ndGlwIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg2MDAgMCkgc2NhbGUoLTEgMSkiIGNvbG9yPSIjNzJmYmZmIi8+Cjwvc3ZnPgo=';
export const raceReady = coupe.decode();
const TAU = Math.PI*2;
function pen(c){
  function box(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
  function poly(fill,...pts){
    c.fillStyle=fill;c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath();c.fill();
  }
  function line(color,width,...pts){
    c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke();
  }
  function disc(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
  function grad(x,y,xx,yy,...cols){
    const g=c.createLinearGradient(x,y,xx,yy);
    cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g
  }
  function glow(x,y,r,col,k=1){
    const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    c.save();c.translate(x,y);c.scale(1,k);c.globalCompositeOperation='lighter';box(-r,-r,2*r,2*r,g);c.restore();
  }
  return {box,poly,line,disc,grad,glow}
}
function randSequence(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
const skies=new Map();
function panorama(step){
  const type=step===4?3:step;
  if(skies.has(type))return skies.get(type);
  const cv=document.createElement('canvas');cv.width=3600;cv.height=466;
  const c=cv.getContext('2d'),{box,poly,line,disc,grad,glow}=pen(c),R=randSequence(628);
  c.translate(1800,0);
  const night=type>=3, white=type===0;
  const shades=night?['#101646','#352895','#9a49d2','#fe708c','#ffb16f']:white?['#56687f','#91a5bb','#c5d3de']:['#2e71b4','#72c5ec','#ffca9e','#ffd797'];
  box(-1800,0,3600,350,grad(0,0,0,342,...shades));
  if(!white){
    for(let i=0;i<1050;i++){
      const x=R()*3600-1800,y=R()*250,r=R();
      if(!night)continue;
      c.globalAlpha=.22+r*.7;disc(x,y,r*1.12,'#fff5ff');
      if(r>.99){line('#ffcfff',.7,x-3,y,x+3,y);line('#fff',.8,x,y-4,x,y+4)}
    }
    c.globalAlpha=1;
    const SX=-85,SY=night?216:type===2?151:102;
    glow(SX,SY,243,night?'#ff4c4677':'#ffdfa198');
    glow(SX,SY,134,'#ff7939a8');
    c.save();c.beginPath();c.arc(SX,SY,73,0,TAU);c.clip();
    const sun=grad(0,SY-72,0,SY+73,'#fffec3','#ffcb6f','#ff4b7e');
    box(SX-74,SY-74,148,79,sun);
    for(let i=0;i<6;i++)box(SX-74,SY+6+i*12,148,10-i*1.35,sun);
    c.restore();
    for(let i=0;i<330;i++){
      const x=R()*3400-1700,y=56+R()*210,w=20+R()*175,h=1+R()**3*11;
      const col=night?(y>155?'#ff96866e':'#d975f65c'):'#fff8e581';
      poly(col,x,y,x+w*.24,y-h*.5,x+w*.29,y-h,x+w*.52,y-h*.9,x+w*.59,y-h*.6,x+w,y,x+w*.56,y+1,x+w*.2,y+1);
    }
    for(let j=0;j<3;j++){
      let y=260;
      for(let x=-1800;x<1800;x+=30){
        let ny=206+Math.sin(x/90)*26+R()*22+21*j;
        poly(night?['#7247a152','#612c916e','#4c2c8a74'][j]:'#527fa452',x,y,x+30,ny,x+30,340,x,340);
        y=ny;
      }
    }
  }
  function tower(x,w,h,d,b=340,beacon=false){
    const y=b-h,side=Math.floor(w*.72), base=night?['#a5529b','#603989','#302574','#171549','#100f35']:white?['#b2beca','#a6b2bf','#8998aa','#74859b','#627389']:['#ffb999','#ab8394','#826581','#525378','#303b5d'];
    const face=base[d];
    box(x,y,w,h,face);box(x+side,y,w-side,h,'#100e3e4f');
    if(white){c.strokeStyle='#edf3f969';c.lineWidth=1;c.strokeRect(x,y,w,h);return}
    const trim=R(), bright=['#ff57be','#60e2ff','#ff965f','#8f89ff','#fa438c'][Math.floor(R()*5)];
    box(x+w*.19,y-w*.1,w*.59,w*.1+.4,face);
    if(trim>.55||beacon){
      let z=y-w*.55;
      box(x+w*.45,z,1.6,w*.55,face);box(x+w*.54,z+w*.12,1,w*.45,face);
      if(night){disc(x+w*.45,z,1.45,'#ff578a');glow(x+w*.45,z,8,'#ff285dbf')}
    }
    const dx=d<=1?4:5+Math.floor(w*.048),dy=d<2?5:4+Math.floor(w*.045);
    for(let yy=y+5;yy<b-3;yy+=dy){
      const lit=R()>.72;
      for(let xx=x+2;xx<x+w-2;xx+=dx){
        const g=R(); if(g<.36)continue;
        c.globalAlpha=(night?.27:.16)+(lit?.4:0)+R()*.24;
        box(xx,yy,dx*(R()>.6?.72:.47),dy*(trim>.64?.24:.42),night?(g>.9?'#ffe09c':g>.69?bright:g>.52?'#80caff':'#acaaff'):'#ffdfbb');
      }
    }
    c.globalAlpha=1;
    if(night&&d>1){
      if(trim<.27||beacon){
        box(x+1,y+2,w-2,2,bright);box(x+1,y+2,2,h*.62,bright);
        glow(x+w*.4,y+2,w*.74,bright+'55',.14);
        if(w>43)for(let i=0;i<3;i++)box(x+w-6-i*4,y+1,1.6,h*.67,bright)
      }
      if(trim>.7)for(let k=0;k<h-9;k+=dy*4)box(x,y+k,w,1.6,bright+'ad');
    }
  }
  for(let j=0;j<5;j++){
    let x=-1800;
    while(x<1800){
      const w=Math.round(7+5*j+R()*(10+13*j)),dst=Math.min(1,Math.abs(x+64)/390);
      let h=12+R()**1.4*(60+j*26)*(dst*.82+.28)+dst*21;
      if(j>1 && Math.abs(x+76)<144) h*=.44;
      if(j==4&&Math.abs(x)>650)h*=1.4;
      tower(x,w,Math.round(h),j);x+=Math.floor(w+R()*j*6);
    }
  }
  // Landmark silhouettes and rooftop neon.
  function spire(x,y,w){
    tower(x-w*.24,w*.5,340-y,2,340,true);tower(x-w*.38,w*.76,320-y,3,340,true);tower(x-w*.5,w,290-y,4,340,true);
    if(night){
      line('#ff95f0',2,x,y-44,x,y+12);glow(x,y-44,14,'#f63a9eb7');
      for(let i=-1;i<=1;i+=2)line('#51eaff',2,x+i*w*.22,y+1,x+i*w*.22,y+22,x+i*w*.35,y+22,x+i*w*.35,y+55,x+i*w*.48,y+55,x+i*w*.48,292);
    }
  }
  spire(248,71,72);tower(162,41,192,3);tower(313,49,233,4);tower(-315,49,214,3);spire(-480,44,94);
  tower(-615,108,252,4);tower(562,95,280,4);
  function sign(x,y,s,txt,color){
    box(x-4,y-4,s+8,txt.length*s+8,'#10102d');box(x-2,y-2,s+4,txt.length*s+4,color);
    box(x,y,s,txt.length*s,'#281336');
    c.textAlign='center';c.font='900 '+s*.89+'px Inter,Segoe UI,sans-serif';c.fillStyle=color;
    [...txt].forEach((ch,i)=>c.fillText(ch,x+s/2,y+(i+.83)*s));glow(x+s/2,y+txt.length*s/2,s*.96,color+'5b',txt.length*.78);
  }
  if(night){sign(-447,139,27,'NOVA','#ff6fac');sign(546,105,25,'HOTEL','#4cfbff');sign(342,154,20,'PIER','#ffbe62')}
  if(!white){
    const fx=-225,fy=278,r=46;
    line('#18134b',4,fx-21,340,fx,fy,fx+21,340);
    for(let a=0;a<24;a++){
      let x=fx+r*Math.sin(TAU*a/24),y=fy+r*Math.cos(TAU*a/24);
      line(night?'#ff82bf':'#303673',1.2,fx,fy,x,y);disc(x,y,3.3,night?(a%3?'#ffe490':'#ff6fc3'):'#5d5d89')
    }
    c.lineWidth=2.7;c.strokeStyle=night?'#ff78e5':'#594169';
    for(let rr of [r,r*.87]){c.beginPath();c.arc(fx,fy,rr,0,TAU);c.stroke()}
    glow(fx,fy,61,'#ff389868');
  }
  box(-1800,340,3600,126,grad(0,340,0,464,...(night?['#1b215f','#2e2364','#100f39']:['#566c91','#334466'])));
  if(!white){
    for(let i=0;i<2500;i++){
      const x=R()*3600-1800,y=R()**2*98;
      let col=['#ff8db3','#97b6ff','#ff6bef','#36defa','#fff9b6'][Math.floor(R()*5)];
      box(x,339,2,2,col);
      box(x-3,y+341,2+y/7,1.4,col+'55');
    }
    for(let i=0;i<50;i++){
      let x=R()*2600-1300,col=['#ff6398','#4fefff','#ffab64'][i%3];
      glow(x,338,28,col+'9a',.8);
      for(let j=0;j<22;j++)box(x-6+R()*14,341+j*3,1+R()*11,1.5,col+'7d')
    }
  }
  skies.set(type,cv);return cv
}


const mod=(x,m)=>((x%m)+m)%m;
export function drawRace(c,W,H,t,step,opts={}){
  c.save();
  const {box,poly,line,disc,grad,glow}=pen(c);
  const night=step>=3,white=!step;
  const S=Math.min(H/720,W/878),width=W/S,hh=H/S;
  c.translate(W/2,H*.49);c.scale(S,S);c.translate(0,-350);
  const left=-width/2,top=350-hh*.49,bottom=top+hh,right=-left;
  const motion=t+ (opts.drift||0), bend=92*Math.sin(t*.266)+92, y0=340;
  const sway=Math.sin(t*.75)*31, sMax=(bottom-339)/380;
  const cx=q=>bend*(1-q)**2+sway*q-30*Math.sin(t*.55)*q*(1-q);
  const y=q=>y0+q*380, x=(q,d)=>cx(q)+q*d;
  const rock=Math.sin(t*.26)*41,city=panorama(step);
  box(left,top,width,hh,night?'#101646':white?'#56687f':'#2e71b4');
  const baseW=Math.max(3600,width+90);
  c.drawImage(city,-baseW/2+rock,0,baseW,466);
  box(left,465,width,bottom,night?'#100f39':'#334466');
  const road=night?grad(0,340,0,720,'#8063ab','#3a3570','#221d4a','#171636','#100e2b'):white?'#566479':grad(0,340,0,720,'#9f8b95','#615478','#373855','#2a3049');
  const strip=(u,v,a,b,color)=>poly(color,x(u,a),y(u),x(u,b),y(u),x(v,b),y(v),x(v,a),y(v));
  function paint(a,b,color,lo=.002,hi=sMax,n=17){
    const p=[];
    for(let i=0;i<=n;i++){let q=lo+(hi-lo)*i/n;p.push(x(q,a),y(q))}
    for(let i=n;i>=0;i--){let q=lo+(hi-lo)*i/n;p.push(x(q,b),y(q))}
    poly(color,...p)
  }
  paint(-1250,1250,road);
  const random=randSequence(764);
  if(!white){
    for(let i=0;i<105;i++){
      let a=(random()*2-1)*1210;
      paint(a,a+random()*45,i%3?'#07093419':'#b498e515',.008,sMax,9)
    }
    if(night){
      for(let side of [-1,1]){
        const clr=side>0?'#24baff':'#ff377b';
        for(let i=0;i<11;i++)paint(side*(460+i*52),side*(523+i*52),clr+'18');
        glow(side*547,542,120,clr+'32',2.1);
      }
      glow(bend,343,221,'#ff618680',.61);
    }
    for(let i=0;i<300;i++){
      const a=random()*2400-1200;
      let q=mod(random()+motion*.36,1.08);
      strip(q,q+random()*.04*q*q,a,a+random()*5,random()>.7?'#e2ecff1f':'#0304234d')
    }
  }
  for(let d of [-1,1]){
    paint(d*1016,d*1029,white?'#becdd8':'#e9dbfa');
    paint(d*1088,d*1102,night?(d==-1?'#ff4677':'#43e5ff'):'#fa9e46');
    paint(d*1122,d*1168,'#100d2f85');
    for(let n=0;n<75;n++){
      const z=.48+(n+1-mod(motion*4.84,1))*.47,q=1/z,r=1/(z+.218);
      if(r>sMax)continue;
      strip(r,q,d*332,d*348,white?'#c3d3de':'#fff6f0de');
      strip(r,q,d*1060,d*1086,night?(d===1?'#8feeff7f':'#ff95c88f'):'#ffdd7aab');
      if(white)strip(r,r+.005*r*r,0,d*1240,'#99ebff');
    }
  }
  // Safety rails and lights scale with projected depth.
  for(let d of [-1,1]){
    const col=night?(d==1?'#2bdaff':'#ff2976'):'#ffe4be',w=1160*d;
    for(let i=0;i<30;i++){
      const q=i/20,r=(i+1)/20,ya=y(q),yb=y(r),a=x(q,w),b=x(r,w);
      const rail=(u,v,fill)=>poly(fill,a,ya-u*q,b,yb-u*r,b,yb-v*r,a,ya-v*q);
      rail(0,103,night?'#161339':white?'#8fa4bc':'#464568');
      rail(3,9,col);rail(18,38,night?'#373063':'#605e7b');
      rail(60,69,night?'#5c4984':'#a3aad2'); rail(76,80,col);rail(96,105,night?'#cbbeec':'#dbdfea');
      rail(126,137,night?'#211c56':'#494660');rail(134,138,col);
    }
    for(let i=82;i>=0;i--){
      const q=1/(.39+(i+1-mod(motion*7.26,1))*.31333);
      if(q>sMax)continue;
      const a=x(q,w),b=y(q);
      box(a-6*q,b-139*q,13*q,137*q,night?'#120e35':'#636786');
      box(a-5*q,b-83*q,11*q,31*q,col);
      if(night&&q>.05)glow(a,b-72*q,69*q,col+'b8',.8)
    }
    if(!white)for(let i=14;i>=0;i--){
      const q=1/(.32+(i+1-mod(motion*.807,1))*2.82);
      let a=x(q,1230*d),b=y(q),off=400*d;
      if(Math.abs(a)>right+q*460)continue;
      c.save();c.translate(a,b);c.scale(q,q);
      const pole=night?'#171537':'#403651';
      line(pole,15,0,-80,0,-925,-off*.56,-1010,-off,-1010);
      line(pole,9,0,-801,-off*.56,-1010);line(night?'#958be8':'#bfbad4',4,-5*d,-110,-5*d,-925,-off*.56,-1008);
      line(col,18,-off*.58,-998,-off,-998);line('#fffee6',10,-off*.65,-996,-off,-996);
      if(night){glow(-off*.8,-997,252,col+'a0',.7);glow(-off*.8,-997,185,'#ffc9d890',.17)}
      if(q>.055){
        line(pole,12,0,-643,-d*97,-643);box(d==-1?4:-147,-644,143,295,col);
        box(d==-1?10:-141,-639,131,284,'#21154c');
        for(let k=0;k<3;k++)line(col,21,d*-41,-583+k*75,d*-88,-544+k*75,d*-41,-505+k*75);
      }
      c.restore();
    }
  }
  if(step>=2){
    // Rival cars occupy the two outer lanes.
    const cars=[];
    for(let i=0;i<10;i++){
      let d=i%2?-1:1,q=1/(.48+mod(Math.floor(i/2)*2.7-motion*(i%2?.53:.46)+(i%2?1.9:.22),13.5));
      cars.push({d,q,i});
    }
    cars.sort((a,b)=>a.q-b.q).forEach(({d,q,i})=>{
      if(q>sMax*1.65)return;const a=x(q,d*(642+Math.sin(i+t*.82)*25)),b=y(q);
      c.save();c.translate(a,b);c.scale(q,q);
      const color=['#36c7ff','#ff3b68','#c1d2ff','#a977ff','#31ebca'][i%5];
      if(night){glow(-117,42,72,'#ff183c66',1.36);glow(117,42,72,'#ff183c66',1.36)}
      box(-173,-10,346,16,'#100d34');box(-155,-74,310,64,'#0b0c22');
      poly(color,-166,-22,-166,-81,-127,-96,-91,-139,87,-139,127,-96,166,-81,166,-22);
      poly('#1e2046',-116,-95,-86,-132,84,-132,118,-95);
      box(-165,-75,330,53,'#16142c');box(-154,-42,308,14,color);
      box(-38,-66,76,23,'#dab9de');
      for(let j of [-1,1]){box(j*113-42,-72,84,25,'#ff1c49');box(j*113-39,-70,78,10,'#fff3a6');glow(j*113,-63,85,'#ff163cbf',.7)}
      c.restore()
    })
  }
  const boost=!!opts.boost,rain=!!opts.rain;
  if(boost){
    for(let i=0;i<120;i++){
      const a=random()*TAU,r=(.45+mod(random()+motion,1)*.9),dx=Math.cos(a)*width*.64,dy=Math.sin(a)*hh*.65;
      line('#81edff66',random()*3,dx*r,330+dy*r,dx*(r+.19),330+dy*(r+.19))
    }
  }
  const carX=sway*1.16+Math.sin(t*.58)*22,carY=617+Math.sin(t*29)*.84;
  c.save();c.translate(carX,carY);c.rotate(.014*Math.sin(t*.81));
  glow(0,-6,274,'#3b33ff80',.22);
  c.fillStyle='#070619c9';c.beginPath();c.ellipse(0,-5,197,22,0,0,TAU);c.fill();
  if(night)for(let i of [-1,1]){
    glow(i*103,51,79,'#ff22405c',1.14);
    for(let j=0;j<36;j++)box(i*(60+random()*88),7+random()*103,3+random()*9,random()*2,'#ff264147')
  }
  if(white){
    poly('#8699ae',-147,-8,-147,-86,-106,-90,-80,-134,78,-134,109,-90,147,-86,147,-8);
    box(-146,-85,292,62,'#4a617d');box(-106,-126,212,38,'#253852');
    for(let i of [-1,1])box(i*100-32,-71,64,17,'#fc5266');
  }else if(coupe.naturalWidth){
    c.drawImage(coupe,-167,-145,334,145);
    for(let d of [-1,1]){
      if(night)glow(d*94,-70,55,'#ff133680',.5);
      if(boost){
        let h=77+Math.sin(53*t)*13;glow(d*106,18,34,'#05cdffdd',2);
        poly('#24dbff',d*106-10,-18,d*106+10,-18,d*125,h);poly('#fff',d*106-6,-18,d*106+6,-18,d*119,h*.55)
      }
    }
  }
  c.restore();
  if(rain){
    for(let i=0;i<380;i++){
      const u=random()*width+left,v=mod(random()+motion*(1+random()),1)*hh+top;
      const k=random()*28+6;
      line('#c8edff67',random()*1.5,u,v,u-k*.34,v+k)
    }
  }
  const vig=c.createRadialGradient(0,353,180,0,353,Math.max(right,556)*1.13);
  vig.addColorStop(0,'#05031b00');vig.addColorStop(1,'#08052480');box(left,top,width,hh,vig);
  if(step===4&&!opts.noHud){
    const speed=Math.round(169+Math.sin(t*1.4)*13+Math.sin(t*.42)*14+(boost?94:0));
    c.save();c.translate(right-47,opts.highMap&&hh>970?top+186:bottom-56);
    c.shadowColor='#0c0c2f';c.shadowBlur=9;c.textAlign='right';c.fillStyle='white';
    c.font='800 87px Race,Inter,sans-serif';c.fillText(speed,-56,0);
    c.font='800 22px Race,Inter,sans-serif';c.fillStyle='#c4faff';c.fillText('KM/H',0,-2);
    c.fillStyle='#ceff54';c.font='800 29px Race,Inter,sans-serif';c.fillText(boost?'6':'5',-7,-29);
    c.shadowBlur=0;
    for(let i=0;i<22;i++)poly(i<speed/295*22?'#bdff50':'#ffffff50',-192+i*9,12,-185+i*9,12,-190+i*9,23,-197+i*9,23);
    c.restore();
    c.save();c.translate(left+129,opts.highMap?top+164:bottom-98);c.rotate(-.22);
    c.lineJoin='round';c.lineCap='round';
    let route=[-56,24,-80,4,-76,-31,-41,-50,-12,-38,-9,-19,21,-4,64,-15,80,-4,75,22,49,34,-9,34,-56,24];
    line('#080927bd',13,...route);line('#e3edffcc',5,...route);
    disc(44,-10,5,'#fd5382');disc(-51,-44,5,'#64ebff');
    const cursor=33-mod(motion*17,77);
    poly('#baff47',cursor-13,31,cursor+8,21,cursor+4,33,cursor+9,43);c.restore()
  }
  c.restore()
}
