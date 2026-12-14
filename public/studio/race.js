/* Harbor City. Seeded skyline, projected roadway and traffic. */
const coupe = new Image();
coupe.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iNjAwIiBoZWlnaHQ9IjI2MCIgdmlld0JveD0iMCAwIDYwMCAyNjAiPgogPHRpdGxlPkxBUlAg4oCUIG1pZG5pZ2h0IHNwcmludDwvdGl0bGU+CiA8ZGVmcz4KICA8bGluZWFyR3JhZGllbnQgaWQ9ImdvbGQiIHgyPSIwIiB5Mj0iMSI+CiAgIDxzdG9wIHN0b3AtY29sb3I9IiNmZmY3OTMiLz48c3RvcCBvZmZzZXQ9Ii4xNCIgc3RvcC1jb2xvcj0iI2ZmYzExNiIvPjxzdG9wIG9mZnNldD0iLjM2IiBzdG9wLWNvbG9yPSIjZmY4MzA2Ii8+PHN0b3Agb2Zmc2V0PSIuNTgiIHN0b3AtY29sb3I9IiNmZjU5MDYiLz48c3RvcCBvZmZzZXQ9Ii42OCIgc3RvcC1jb2xvcj0iI2ZmYjgwYSIvPjxzdG9wIG9mZnNldD0iLjg4IiBzdG9wLWNvbG9yPSIjZTUzNjA4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjNjAwOTM4Ii8+CiAgPC9saW5lYXJHcmFkaWVudD4KICA8bGluZWFyR3JhZGllbnQgaWQ9ImdsYXNzIiB4Mj0iMCIgeTI9IjEiPgogICA8c3RvcCBzdG9wLWNvbG9yPSIjN2E3MGZmIi8+PHN0b3Agb2Zmc2V0PSIuMiIgc3RvcC1jb2xvcj0iIzM3MzE5NSIvPjxzdG9wIG9mZnNldD0iLjY0IiBzdG9wLWNvbG9yPSIjMTkxODNmIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMDgwOTI0Ii8+CiAgPC9saW5lYXJHcmFkaWVudD4KICA8bGluZWFyR3JhZGllbnQgaWQ9InJpbSI+CiAgIDxzdG9wIHN0b3AtY29sb3I9IiNmZjY3ZDUiLz48c3RvcCBvZmZzZXQ9Ii4yNCIgc3RvcC1jb2xvcj0iI2ZmNDI3OSIvPjxzdG9wIG9mZnNldD0iLjQ1IiBzdG9wLWNvbG9yPSIjNTczODg0Ii8+PHN0b3Agb2Zmc2V0PSIuNyIgc3RvcC1jb2xvcj0iIzI2NDFhMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzYzZmFmZiIvPgogIDwvbGluZWFyR3JhZGllbnQ+CiAgPGxpbmVhckdyYWRpZW50IGlkPSJmb2lsIiB4Mj0iMCIgeTI9IjEiPgogICA8c3RvcCBzdG9wLWNvbG9yPSIjOGJhNWY0Ii8+PHN0b3Agb2Zmc2V0PSIuMTYiIHN0b3AtY29sb3I9IiM0NzQ1OTIiLz48c3RvcCBvZmZzZXQ9Ii4zNyIgc3RvcC1jb2xvcj0iIzE5MTczMSIvPjxzdG9wIG9mZnNldD0iLjY0IiBzdG9wLWNvbG9yPSIjMDcwNTIyIi8+PHN0b3Agb2Zmc2V0PSIuODEiIHN0b3AtY29sb3I9IiM0NTQ0NzQiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMwZDBhMjQiLz4KICA8L2xpbmVhckdyYWRpZW50PgogIDxsaW5lYXJHcmFkaWVudCBpZD0icnViYmVyIj4KICAgPHN0b3Agc3RvcC1jb2xvcj0iIzMwMjc0OSIvPjxzdG9wIG9mZnNldD0iLjEiIHN0b3AtY29sb3I9IiMxNTE1MmEiLz48c3RvcCBvZmZzZXQ9Ii42OCIgc3RvcC1jb2xvcj0iIzA2MDQxNSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzE3MTAyMyIvPgogIDwvbGluZWFyR3JhZGllbnQ+CiAgPGxpbmVhckdyYWRpZW50IGlkPSJ0YWlsIiB4Mj0iMCIgeTI9IjEiPgogICA8c3RvcCBzdG9wLWNvbG9yPSIjMjcwODI4Ii8+PHN0b3Agb2Zmc2V0PSIuMTYiIHN0b3AtY29sb3I9IiMwNzA1MTkiLz48c3RvcCBvZmZzZXQ9Ii44IiBzdG9wLWNvbG9yPSIjMTcwYTIyIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjNDgwZDMyIi8+CiAgPC9saW5lYXJHcmFkaWVudD4KICA8cmFkaWFsR3JhZGllbnQgaWQ9ImhvdCI+CiAgIDxzdG9wIHN0b3AtY29sb3I9IiNmZmZjZGIiLz48c3RvcCBvZmZzZXQ9Ii4yIiBzdG9wLWNvbG9yPSIjZmY2ZDRjIi8+PHN0b3Agb2Zmc2V0PSIuNDUiIHN0b3AtY29sb3I9IiNmZjAzMmIiLz48c3RvcCBvZmZzZXQ9Ii42MyIgc3RvcC1jb2xvcj0iI2ZmMDAzYyIgc3RvcC1vcGFjaXR5PSIuNyIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI2ZmMDA1ZiIgc3RvcC1vcGFjaXR5PSIwIi8+CiAgPC9yYWRpYWxHcmFkaWVudD4KICA8cmFkaWFsR3JhZGllbnQgaWQ9ImJsb29tIj4KICAgPHN0b3Agc3RvcC1jb2xvcj0iI2ZmMDMyMCIgc3RvcC1vcGFjaXR5PSIuNjYiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiNmZjAwN2EiIHN0b3Atb3BhY2l0eT0iMCIvPgogIDwvcmFkaWFsR3JhZGllbnQ+CiAgPGcgaWQ9IndoZWVsIj4KICAgPHBhdGggZD0iTTM1IDE2M0wxMjIgMTczTDEyNiAyMzhRMTI0IDI1NyAxMTcgMjU3SDQzUTM0IDI1NyAzMyAyNDRaIiBmaWxsPSJ1cmwoI3J1YmJlcikiIHN0cm9rZT0iIzA1MDQxNiIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiAgIDxwYXRoIGQ9Ik00MSAyNDlMNDAgMTkzTTUxIDI1M0w1MCAxOTVNMTAzIDI1NUwxMDQgMjA1TTExMiAyNTRMMTEzIDIwNyIgc3Ryb2tlPSIjMDMwMzEyIiBzdHJva2Utd2lkdGg9IjQiLz4KICAgPHBhdGggZD0iTTU1IDIyMUw3NiAyMzVMOTggMjI1TTU1IDIzMUw3NiAyNDVMOTggMjM1TTU1IDI0MUw3NiAyNTVMOTggMjQ1IiBmaWxsPSJub25lIiBzdHJva2U9IiMyMDFiMzYiIHN0cm9rZS13aWR0aD0iMiIvPgogICA8cGF0aCBkPSJNMzQgMjA4VjI0N0wzOSAyNTRMMzggMjA3WiIgZmlsbD0iY3VycmVudENvbG9yIiBvcGFjaXR5PSIuNjgiLz4KICA8L2c+CiAgPGcgaWQ9Im1pcnJvciI+CiAgIDxwYXRoIGQ9Ik05NyA4N0w3MiA3Mkw2MSA1OFEzOSA1MSAxNSA1NFE0IDU1IDMgNjBMOSA3Nkw1MiA4NEw2MSA4MEw3NCA5MloiIGZpbGw9IiMxMDBkMjQiIHN0cm9rZT0iIzEwMDYyNSIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiAgIDxwYXRoIGQ9Ik02MSA2Mkw1MyA3M0w3IDY1TDUgNTlRMjYgNDggNTggNTlaIiBmaWxsPSIjZmZhZTA4Ii8+CiAgIDxwYXRoIGQ9Ik00IDYwUTI0IDQ2IDU3IDU5TDIzIDU2TDcgNjNMMTAgNzRaIiBmaWxsPSJjdXJyZW50Q29sb3IiLz4KICAgPHBhdGggZD0iTTE1IDU4TDMwIDU1TDQ3IDU4WiIgZmlsbD0iI2ZmZjNhYyIvPgogICA8cGF0aCBkPSJNMTIgNzZMOCA2N0w0NyA3N1oiIGZpbGw9IiM2NzM4NmEiLz4KICA8L2c+CiAgPGcgaWQ9InBpbGxhciI+CiAgIDxwYXRoIGQ9Ik03NyA5MEwxMzIgMzRMMTYzIDI0TDEzMyA3OFoiIGZpbGw9IiMwOTA5MjQiLz4KICAgPHBhdGggZD0iTTkwIDc5TDEzMiAzN0wxMTYgNzBMMTE3IDc0WiIgZmlsbD0iIzM2MzQ2MCIvPgogICA8cGF0aCBkPSJNOTEgNzZMMTM1IDMxTDE1OSAyM0wxNDUgMzRMMTI5IDQwWiIgZmlsbD0iY3VycmVudENvbG9yIi8+CiAgIDxwYXRoIGQ9Ik03OSA4N0wxMTcgNjhRMTQ5IDIwIDE3NiAxMUwxOTAgMTJMMTQwIDc1WiIgZmlsbD0iI2ZmODIwNiIvPgogICA8cGF0aCBkPSJNMTAxIDgwTDEyNyA2MFExNTEgMjIgMTczIDE0TDE4OCAxMkwxNTYgMzVMMTMyIDc2WiIgZmlsbD0iI2ZmY2UxMiIvPgogICA8cGF0aCBkPSJNMTA4IDcyTDEzNSA0NkwxNTYgMjVMMTY1IDIyTDE0MyA0M0wxMzMgNTlaIiBmaWxsPSIjZmZmNWFjIi8+CiAgPC9nPgogIDxnIGlkPSJicmFja2V0Ij4KICAgPHBhdGggZD0iTTExNSA5OEwxMzkgNjdMMTUyIDY4TDE0NCA5M0wxNjEgOTdaIiBmaWxsPSIjMjMwYzJiIi8+CiAgIDxwYXRoIGQ9Ik0xMjYgOTRMMTQyIDcwTDEzNSA5MloiIGZpbGw9ImN1cnJlbnRDb2xvciIvPgogICA8cGF0aCBkPSJNMTM4IDk1TDE1MCA3MEwxNDMgOTZaIiBmaWxsPSIjMDgwODFjIi8+CiAgPC9nPgogIDxnIGlkPSJ3aW5ndGlwIj4KICAgPHBhdGggZD0iTTU5IDQ5TDgzIDUxTDgyIDc0TDY2IDc5TDU3IDU1WiIgZmlsbD0iIzBlMGIyMiIgc3Ryb2tlPSIjMDcwNDFiIiBzdHJva2Utd2lkdGg9IjMiLz4KICAgPHBhdGggZD0iTTU3IDQ4TDc3IDQ5TDcxIDUxTDYwIDUyTDY2IDc1TDYxIDY5WiIgZmlsbD0iY3VycmVudENvbG9yIi8+CiAgIDxwYXRoIGQ9Ik02NSA1M0w3OSA1Mkw3OCA3MUw3MSA3M1oiIGZpbGw9IiMzOTMwNjQiLz4KICAgPHBhdGggZD0iTTY3IDU1SDc3VjU5SDY5WiIgZmlsbD0iI2VkZjNmZiIvPgogIDwvZz4KICA8ZyBpZD0iaGF1bmNoIj4KICAgPHBhdGggZD0iTTgwIDgzTDYyIDg3TDQ0IDEwMUwyNiAxMzdMMjcgMTgzTDQwIDIxMUw2OCAyMTRMNjAgMTkxTDY5IDE2Mkw1MCAxMTNaIiBmaWxsPSIjYWQyMjMwIi8+CiAgIDxwYXRoIGQ9Ik03OSA4NUw0MyAxMDVMMjggMTM2TDMwIDE2M0w1MiAxNjlMNjcgMTYwTDUyIDEyOUw1MyAxMDlaIiBmaWxsPSIjZmY3ZTA4Ii8+CiAgIDxwYXRoIGQ9Ik00OSAxMDlMMzAgMTQxTDI5IDE2M0w0NSAxNjZMNDEgMTU0WiIgZmlsbD0iI2ZmY2UxMSIvPgogICA8cGF0aCBkPSJNODIgODFMNjEgODhMMzggMTEwTDI5IDEzMkw0NSAxMTNMNjEgMTAxTDEwMCA5MloiIGZpbGw9IiNmZmRjMjYiLz4KICAgPHBhdGggZD0iTTU0IDEwMUw2OSA4OUw5NSA4NEw4OCA5MFoiIGZpbGw9IiNmZmZiYjEiLz4KICAgPHBhdGggZD0iTTg3IDgwTDU5IDg2TDM4IDEwNkwyNCAxMzVMMjQgMTgyTDM1IDIwN0wzMSAxNzZMMjggMTM3TDQyIDExMEw2MiA5MFoiIGZpbGw9ImN1cnJlbnRDb2xvciIvPgogICA8cGF0aCBkPSJNMzAgMTgyTDMyIDE2NUw3MiAxNjZMOTEgMTc2TDU1IDE2OUw0MyAxNzFaIiBmaWxsPSIjZmZiYjE2Ii8+CiAgIDxwYXRoIGQ9Ik0yOSAxODVMMzUgMjA0TDkwIDIxN0w3MSAxOTlMNTAgMTc4WiIgZmlsbD0iIzMzMTEzOSIvPgogICA8cGF0aCBkPSJNMzggMTgyTDY2IDE4OEw4MyAyMDRMNDIgMTk2WiIgZmlsbD0iIzA5MDcyMCIvPgogICA8cGF0aCBkPSJNNDAgMTg2TDY2IDE5MU00MiAxOTNMNzMgMTk5IiBzdHJva2U9IiM2MjUwODEiIHN0cm9rZS13aWR0aD0iMiIvPgogICA8cGF0aCBkPSJNNTEgMTczTDg1IDE3Nkw5NiAxODJMNTggMTgwWiIgZmlsbD0iI2ZmMWIyYyIgc3Ryb2tlPSIjODgxNzJjIiBzdHJva2Utd2lkdGg9IjIiLz4KICAgPHBhdGggZD0iTTU3IDE3NUw4NCAxNzhMODggMTgwTDU5IDE3N1oiIGZpbGw9IiNmZmYwYTMiLz4KICAgPHBhdGggZD0iTTMzIDIwM0w4MCAyMTNMOTUgMjI1TDQ3IDIxN1oiIGZpbGw9IiM4MzIzNGEiLz4KICAgPHBhdGggZD0iTTMzIDIwMUw3MiAyMTFMODEgMjE2TDQ0IDIxMVoiIGZpbGw9ImN1cnJlbnRDb2xvciIvPgogICA8cGF0aCBkPSJNNDAgMjEyTDk1IDIyMkwxMDAgMjI5TDQ1IDIyMFoiIGZpbGw9IiMwODA3MjMiLz4KICAgPHBhdGggZD0iTTU2IDEwOEw5NSAxMDNMMjA1IDEwNEwxOTMgMTA5TDYyIDExM0w3NyAxNThMOTQgMTYyTDYyIDE1OVoiIGZpbGw9IiNkYjM1MTMiLz4KICA8L2c+CiAgPGcgaWQ9ImxhbXAiPgogICA8Y2lyY2xlIHI9IjI2IiBmaWxsPSIjMDQwNDE4Ii8+CiAgIDxjaXJjbGUgcj0iMjMiIGZpbGw9IiM2OTAwMjciIHN0cm9rZT0iI2JmMTIzYyIgc3Ryb2tlLXdpZHRoPSIyIi8+CiAgIDxjaXJjbGUgcj0iMzkiIGZpbGw9InVybCgjaG90KSIvPgogICA8Y2lyY2xlIHI9IjE3IiBmaWxsPSIjZmYxNTM1IiBzdHJva2U9IiNmZjc5NTkiIHN0cm9rZS13aWR0aD0iNyIvPgogICA8Y2lyY2xlIHI9IjE3IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmYwYjUiIHN0cm9rZS13aWR0aD0iMy44Ii8+CiAgIDxjaXJjbGUgcj0iMTAuOCIgZmlsbD0iI2E0MDAyYyIvPgogICA8Y2lyY2xlIHI9IjcuNyIgZmlsbD0iI2ZjMTE0MCIvPgogICA8cGF0aCBkPSJNLTgtM1EwLTEzIDgtM0wzLTJILTVaIiBmaWxsPSIjZmZhZTk2Ii8+CiAgIDxwYXRoIGQ9Ik0tMTYtMTZRLTQtMjUgMTItMTlMOS0xNlEtMS0yMC0xNi0xNiIgZmlsbD0id2hpdGUiIG9wYWNpdHk9Ii43Ii8+CiAgPC9nPgogIDxnIGlkPSJsaWdodHMiPgogICA8cGF0aCBkPSJNNjIgMTE0TDEwNyAxMTBIMTk3TDIwNiAxMTlMMTk1IDE1NEwxODAgMTU5TDc5IDE1NloiIGZpbGw9IiM1MDA2MjIiLz4KICAgPHBhdGggZD0iTTY0IDExNkw5OSAxMTNIMTkwTDE5NiAxMTlMMTkwIDE1MEwxODAgMTU1SDgxWiIgZmlsbD0iIzBjMDQxYiIvPgogICA8cGF0aCBkPSJNMjA4IDEyMUgyMzJMMjI4IDEzMUgyMDVaIiBmaWxsPSIjYjZjNmY3Ii8+CiAgIDxwYXRoIGQ9Ik0yMDggMTIySDIzMEwyMjggMTI2SDIwNloiIGZpbGw9IiNmOWZlZmYiLz4KICAgPHBhdGggZD0iTTIwNSAxMzZIMjI4TDIyNiAxNDJIMjA0WiIgZmlsbD0iI2ZhNzAyMiIvPgogICA8cGF0aCBkPSJNMjAzIDE0N0gyMjVMMjIzIDE1MUgyMDFaIiBmaWxsPSIjODcyMDQwIi8+CiAgIDxlbGxpcHNlIGN4PSIxMzUiIGN5PSIxMzUiIHJ4PSIxMTIiIHJ5PSI0OSIgZmlsbD0idXJsKCNibG9vbSkiLz4KICAgPHVzZSB4bGluazpocmVmPSIjbGFtcCIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMTA1IDEzNCkiLz4KICAgPHVzZSB4bGluazpocmVmPSIjbGFtcCIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMTY0IDEzNCkgc2NhbGUoLjk0KSIvPgogIDwvZz4KICA8ZyBpZD0icGlwZSI+CiAgIDxwYXRoIGQ9Ik03NCAyMTRRODAgMTk2IDEwOCAxOTVMMTczIDE5OEwxNjAgMjMwTDEwNiAyMzRaIiBmaWxsPSIjMGIwOTFmIi8+CiAgIDxwYXRoIGQ9Ik04NCAyMTFMOTggMjAxTDE0NSAxOTZMMTY0IDIwMkwxNTQgMjI0TDExNSAyMzhMODggMjMwWiIgZmlsbD0iIzJmMjI0NCIvPgogICA8ZWxsaXBzZSBjeD0iMTE3IiBjeT0iMjIwIiByeD0iMzIiIHJ5PSIyMCIgZmlsbD0idXJsKCNmb2lsKSIgc3Ryb2tlPSIjMDgwNjFhIiBzdHJva2Utd2lkdGg9IjMiLz4KICAgPGVsbGlwc2UgY3g9IjExNyIgY3k9IjIyMiIgcng9IjI3IiByeT0iMTYiIGZpbGw9IiMwNTA0MTkiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2Utd2lkdGg9IjIiLz4KICAgPGVsbGlwc2UgY3g9IjExNyIgY3k9IjIyMCIgcng9IjIxIiByeT0iMTEiIGZpbGw9IiMwMTAxMGIiLz4KICAgPHBhdGggZD0iTTk0IDIxMVExMTUgMTk1IDE0MiAyMTFRMTE2IDIwMSA5NCAyMTEiIGZpbGw9IiNmNGZhZmYiLz4KICAgPHBhdGggZD0iTTk4IDIyOFExMTggMjQxIDEzNiAyMjdMMTM2IDIzMFExMTggMjQyIDk4IDIyOCIgZmlsbD0iIzczNmRiZSIvPgogICA8cGF0aCBkPSJNMTYzIDIxNUwxNzEgMjQwTDE3OSAyNDJMMTg0IDIxM0wyMTAgMjE2TDIxNSAyNDRMMjIyIDI0NUwyMzAgMjE2TDI1NiAyMTdMMjYxIDI0NUwyNjkgMjQ1TDI3NSAyMTZWMjA5SDE1M1oiIGZpbGw9IiMwODA2MWIiLz4KICAgPHBhdGggZD0iTTE2MyAyMTVMMTcyIDI0MEwxNzQgMjQwTDE2OCAyMTZNMjExIDIxNkwyMTYgMjQzTDIxOCAyNDNMMjE2IDIxNk0yNTUgMjE2TDI2MSAyNDRMMjY0IDI0NEwyNjEgMjE2IiBmaWxsPSIjNTI0MDc3Ii8+CiAgPC9nPgogPC9kZWZzPgogPGcgY29sb3I9IiNmZjUxYzUiPgogIDx1c2UgeGxpbms6aHJlZj0iI3doZWVsIi8+PHVzZSB4bGluazpocmVmPSIjbWlycm9yIi8+CiA8L2c+CiA8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSg2MDAgMCkgc2NhbGUoLTEgMSkiIGNvbG9yPSIjNjRmYWZmIj4KICA8dXNlIHhsaW5rOmhyZWY9IiN3aGVlbCIvPjx1c2UgeGxpbms6aHJlZj0iI21pcnJvciIvPgogPC9nPgogPHBhdGggZD0iTTcyIDk3TDE0NCAzMFExNTYgOCAxOTIgNVEzMDAtMyA0MDggNVE0NDQgOCA0NTYgMzBMNTI4IDk3WiIgZmlsbD0iI2ZmYmEwYiIgc3Ryb2tlPSIjMGQwNjFmIiBzdHJva2Utd2lkdGg9IjQiLz4KIDxwYXRoIGQ9Ik0xNTUgMjNRMTY3IDcgMTkzIDZRMzAwLTIgNDA3IDZRNDMzIDcgNDQ1IDIzTDQxMCAxNkgxOTBaIiBmaWxsPSIjZmZlODM4Ii8+CiA8cGF0aCBkPSJNMTY3IDE0UTE4Ny0xIDMzMyA0TDIwNyA5TDE5MSAxMloiIGZpbGw9IiNmZmZjY2EiLz4KIDxwYXRoIGQ9Ik0zNzIgNUw0MTYgOEw0MzggMTdMNDExIDEzWiIgZmlsbD0iI2Y4ZmZmNyIvPgogPHVzZSB4bGluazpocmVmPSIjcGlsbGFyIiBjb2xvcj0iI2ZmNTdjYyIvPgogPHVzZSB4bGluazpocmVmPSIjcGlsbGFyIiBjb2xvcj0iIzg0ZmNmZiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoNjAwIDApIHNjYWxlKC0xIDEpIi8+CiA8cGF0aCBkPSJNMTE3IDgxTDE2MiAzMFExNzEgMTcgMTk0IDE1UTMwMCA5IDQwNiAxNVE0MjkgMTcgNDM4IDMwTDQ4MyA4MVoiIGZpbGw9IiMwNzA3MWMiIHN0cm9rZT0iI2I1MzkxOSIgc3Ryb2tlLXdpZHRoPSIyLjUiLz4KIDxwYXRoIGQ9Ik0xMzAgNzdMMTcxIDMxUTE3OSAyMSAxOTMgMjBRMzAwIDEzIDQwNyAyMFE0MjEgMjEgNDI5IDMxTDQ3MCA3N1oiIGZpbGw9InVybCgjZ2xhc3MpIi8+CiA8cGF0aCBkPSJNMTUwIDU3TDE3MyAzMFExODIgMjAgMjA5IDIwTDE4NSA1N1pNMTk2IDU0TDIyMCAyMEgyMzFMMjA3IDU0WiIgZmlsbD0iI2ZlNmZiMSIgb3BhY2l0eT0iLjQyIi8+CiA8cGF0aCBkPSJNMjkwIDE4TDQxMiAyMkw0MjkgMzRMMjk3IDI2TDI1NyAxOVoiIGZpbGw9IiNhMmMzZmYiIG9wYWNpdHk9Ii40OCIvPgogPHBhdGggZD0iTTM4MCAxOUw0MTQgMjNMNDQ5IDU1TDQyNCA1NVoiIGZpbGw9IiM0ZGViZmYiIG9wYWNpdHk9Ii42NSIvPgogPHBhdGggZD0iTTE4NiA0OEwxOTEgMzhIMjI1TDIzMiA0OUwyMzggNjhIMTc2Wk00MTQgNDhMNDA5IDM4SDM3NUwzNjggNDlMMzYyIDY4SDQyNFoiIGZpbGw9IiMwYzA5MjUiIG9wYWNpdHk9Ii44MiIvPgogPHBhdGggZD0iTTE3MiAzMVEzMDAgMjUgNDI4IDMxTTE2MyA0MVEzMDAgMzUgNDM3IDQxTTE1NSA1MVEzMDAgNDUgNDQ1IDUxIiBzdHJva2U9IiNhY2M3ZmYiIHN0cm9rZS1vcGFjaXR5PSIuMjEiIHN0cm9rZS13aWR0aD0iMS42IiBmaWxsPSJub25lIi8+CiA8cGF0aCBkPSJNMjMgMTM2TDM3IDEwNkw1OSA4NkwxMjggNzVRMzAwIDgxIDQ3MiA3NUw1NDEgODZMNTYzIDEwNkw1NzcgMTM2VjE4Mkw1NjcgMjA3TDU1MCAyMTlMNDczIDIyN0w0MzcgMjM5TDM2MyAyNDJIMjM3TDE2MyAyMzlMMTI3IDIyN0w1MCAyMTlMMzMgMjA3TDIzIDE4MloiIGZpbGw9InVybCgjZ29sZCkiIHN0cm9rZT0iIzA4MDUxYiIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+CiA8cGF0aCBkPSJNODEgOTJMMTMyIDczUTMwMCA3OSA0NjggNzNMNTE5IDkyTDQ5MyA5NkgxMDdaIiBmaWxsPSIjZmZiMjFhIi8+CiA8cGF0aCBkPSJNOTUgODVMMTQzIDc2TDQ1NCA3N0w1MDQgODVMNDIxIDgzTDE3NCA4NFoiIGZpbGw9IiNlYzQ2MDgiLz4KIDxwYXRoIGQ9Ik04MyAxMDFMMTA2IDk1SDQ5NEw1MTcgMTAxTDQ3MiAxMDVIMTI4WiIgZmlsbD0iI2ZmZTYyNyIvPgogPHBhdGggZD0iTTcxIDEwNEwxMDAgOThMMjkxIDk5TDI2MyAxMDJMMTEyIDEwNFpNNDQ2IDk5TDQ5MyA5OEw1MTIgMTAzWiIgZmlsbD0iI2ZmZmFiNiIvPgogPHBhdGggZD0iTTEwMSA5N0wxNTcgOTFINDQzTDQ5OSA5N0w0MTcgOTVIMTgzWiIgZmlsbD0iIzdlMWMyNCIvPgogPHVzZSB4bGluazpocmVmPSIjaGF1bmNoIiBjb2xvcj0iI2ZmNWZjZCIvPgogPHVzZSB4bGluazpocmVmPSIjaGF1bmNoIiBjb2xvcj0iIzYwZmNmZiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoNjAwIDApIHNjYWxlKC0xIDEpIi8+CiA8cGF0aCBkPSJNNTUgMTE0TDc1IDEwOUwxNzIgMTA3SDQyOEw1MjUgMTA5TDU0NSAxMTRMNTMxIDE1NUw1MDcgMTYxTDM5NyAxNjZIMjAzTDkzIDE2MUw2OSAxNTVaIiBmaWxsPSJ1cmwoI3RhaWwpIiBzdHJva2U9IiM3YTE0MmEiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgogPHBhdGggZD0iTTY2IDExNUwxMTkgMTEwSDIyN0wyMzcgMTE0TDM2MiAxMTRMMzczIDExMEw0ODEgMTEwTDUzNCAxMTUiIHN0cm9rZT0idXJsKCNyaW0pIiBzdHJva2Utd2lkdGg9IjIuOCIgZmlsbD0ibm9uZSIvPgogPHVzZSB4bGluazpocmVmPSIjbGlnaHRzIi8+CiA8dXNlIHhsaW5rOmhyZWY9IiNsaWdodHMiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDYwMCAwKSBzY2FsZSgtMSAxKSIvPgogPHBhdGggZD0iTTIzNyAxMTZMMjUwIDExMUgzNTBMMzYzIDExNkwzNzAgMTU4SDIzMFoiIGZpbGw9IiMwODA2MWQiIHN0cm9rZT0iIzQ4MTYyZCIgc3Ryb2tlLXdpZHRoPSIyIi8+CiA8cGF0aCBkPSJNMjU4IDExNEgzNDJMMzUxIDExOEgyNDlaIiBmaWxsPSIjYWJhYWY0Ii8+CiA8cmVjdCB4PSIyNDkiIHk9IjEyMCIgd2lkdGg9IjEwMiIgaGVpZ2h0PSIzNiIgcng9IjQiIGZpbGw9IiNmNGVmZmYiIHN0cm9rZT0iIzY3NjY5YSIgc3Ryb2tlLXdpZHRoPSIyIi8+CiA8cGF0aCBkPSJNMjUxIDEyNEgzNDlWMTMyTDI1MSAxMjdaIiBmaWxsPSIjYzRjMGVhIi8+CiA8cGF0aCBkPSJNMjY2IDEyOVYxNDZIMjc4TTI4MiAxNDdMMjg3IDEzMEgyOTRMMjk5IDE0N00yODQgMTQxSDI5N00zMDQgMTQ4VjEzMEgzMTVRMzIxIDEzMCAzMTkgMTM2UTMxOSAxMzkgMzE0IDEzOUgzMDVNMzEyIDEzOUwzMjAgMTQ3TTMyNSAxNDhWMTMwSDMzNFEzMzkgMTMwIDMzOSAxMzVRMzM5IDE0MCAzMzQgMTQwSDMyNSIgc3Ryb2tlPSIjMTMwZDMzIiBmaWxsPSJub25lIiBzdHJva2Utd2lkdGg9IjQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHRyYW5zZm9ybT0idHJhbnNsYXRlKC0yKSIvPgogPGcgZmlsbD0iIzViNTQ3ZiI+PGNpcmNsZSBjeD0iMjU1IiBjeT0iMTM4IiByPSIyIi8+PGNpcmNsZSBjeD0iMzQ1IiBjeT0iMTM4IiByPSIyIi8+PC9nPgogPHBhdGggZD0iTTY5IDE2MEwxODcgMTY3SDQxM0w1MzEgMTYwTDUwNCAxNjdMMzk3IDE3MkgyMDNMOTYgMTY3WiIgZmlsbD0iI2ZmZjE3MSIvPgogPHBhdGggZD0iTTgzIDE2OUwxNzkgMTc5SDQyMUw1MTcgMTY5TDQ1MyAxODhMMzgzIDE5MUgyMTdMMTQ3IDE4OFoiIGZpbGw9IiNmZjk0MDciLz4KIDxwYXRoIGQ9Ik00NCAxNzFMMTcxIDE3OUgyMjdMMjA0IDE4MkwxNDQgMTgxWk00NjAgMTc4TDU1NSAxNjlMNDkyIDE3OFoiIGZpbGw9IiNmZmRjNTUiLz4KIDxwYXRoIGQ9Ik0xMDAgMTkwTDIxOCAxOTZIMzgyTDUwMCAxOTBMNDYzIDIwN0w0MTUgMjIyTDE4NSAyMjJMMTM3IDIwN1oiIGZpbGw9IiM5NDFkMmMiLz4KIDxwYXRoIGQ9Ik04NiAyMTZMMTQ0IDE5OEwyMDUgMjAxSDM5NUw0NTYgMTk4TDUxNCAyMTZMNDQ4IDI0MEwzNjkgMjQ1SDIzMUwxNTIgMjQwWiIgZmlsbD0iIzEwMGMyNCIvPgogPHBhdGggZD0iTTExNSAyMDNMMTY3IDIwMEwyMTMgMjA2SDM4N0w0MzMgMjAwTDQ4NSAyMDNMNDUxIDIwOEw0MjIgMjE3TDM3NSAyMjVIMjI1TDE3OCAyMTdMMTQ5IDIwOFoiIGZpbGw9InVybCgjZm9pbCkiLz4KIDxwYXRoIGQ9Ik0xNjMgMjA2TDIyNyAyMTRIMzczTDQzNyAyMDZMNDE3IDIyM0wzNzkgMjMxSDIyMUwxODMgMjIzWiIgZmlsbD0iIzIzMTgzZSIvPgogPHBhdGggZD0iTTE3OCAyMzVMMjM3IDIzOUgzNjNMNDIyIDIzNUwzOTcgMjQwSDIwM1oiIGZpbGw9InVybCgjcmltKSIvPgogPHVzZSB4bGluazpocmVmPSIjcGlwZSIgY29sb3I9IiNmZjUyYTciLz4KIDx1c2UgeGxpbms6aHJlZj0iI3BpcGUiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDYwMCAwKSBzY2FsZSgtMSAxKSIgY29sb3I9IiM3MGRiZmYiLz4KIDx1c2UgeGxpbms6aHJlZj0iI2JyYWNrZXQiIGNvbG9yPSIjZmY3NWMyIi8+CiA8dXNlIHhsaW5rOmhyZWY9IiNicmFja2V0IiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg2MDAgMCkgc2NhbGUoLTEgMSkiIGNvbG9yPSIjNjRmYWZmIi8+CiA8cGF0aCBkPSJNNzAgNTNRMzAwIDQ4IDUzMCA1M0w1MzQgNjlMNDY4IDczTDEzMiA3M0w2NiA2OVoiIGZpbGw9IiMwNzA1MWMiIHN0cm9rZT0iIzA3MDQxNyIgc3Ryb2tlLXdpZHRoPSIzIi8+CiA8cGF0aCBkPSJNNzIgNTNRMzAwIDQ4IDUyOCA1M1Y2NEw0MzYgNjdIMTY0TDcyIDY0WiIgZmlsbD0idXJsKCNmb2lsKSIvPgogPHBhdGggZD0iTTcyIDUzUTMwMCA0OCA1MjggNTNMNTI0IDU2TDM5MiA1NEgyMDhMNzYgNTZaIiBmaWxsPSJ1cmwoI3JpbSkiLz4KIDxwYXRoIGQ9Ik03OCA2NEwyMDQgNjhMMTE1IDY4Wk01MjIgNjRMMzk2IDY4TDQ4NSA2OFoiIGZpbGw9IiM4ODgyYzMiLz4KIDxwYXRoIGQ9Ik0yNTQgNjVIMzQ2TDM0MiA3MEgyNThaIiBmaWxsPSIjZmYxMjNkIi8+CiA8cGF0aCBkPSJNMjYxIDY2SDMzOSIgc3Ryb2tlPSIjZmZiMDkzIiBzdHJva2Utd2lkdGg9IjIiLz4KIDx1c2UgeGxpbms6aHJlZj0iI3dpbmd0aXAiIGNvbG9yPSIjZmY1NGNiIi8+CiA8dXNlIHhsaW5rOmhyZWY9IiN3aW5ndGlwIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg2MDAgMCkgc2NhbGUoLTEgMSkiIGNvbG9yPSIjNzJmYmZmIi8+Cjwvc3ZnPgo=';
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
