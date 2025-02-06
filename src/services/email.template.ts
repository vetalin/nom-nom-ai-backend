export const emailTemplate = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{title}}</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f8f9fa;
        }
        .container {
            background-color: #ffffff;
            border-radius: 10px;
            box-shadow: 0 2px 5px rgba(0,0,0,0.1);
            overflow: hidden;
        }
        .header {
            background-color: #FF6B6B;
            padding: 20px;
            text-align: center;
            color: white;
        }
        .header h1 {
            margin: 0;
            font-size: 24px;
        }
        .content {
            padding: 30px;
            background-color: #ffffff;
        }
        .button {
            display: inline-block;
            padding: 12px 24px;
            background-color: #FF6B6B;
            color: #ffffff !important;
            text-decoration: none;
            border-radius: 5px;
            font-weight: bold;
            margin: 20px 0;
            text-align: center;
        }
        .button:hover {
            background-color: #ff5252;
        }
        .footer {
            margin-top: 20px;
            text-align: center;
            font-size: 0.9em;
            color: #666;
            padding: 20px;
            border-top: 1px solid #eee;
        }
        .code {
            font-size: 24px;
            font-weight: bold;
            text-align: center;
            padding: 15px;
            background-color: #f8f9fa;
            border-radius: 5px;
            margin: 20px 0;
            letter-spacing: 2px;
        }
        @media only screen and (max-width: 600px) {
            body {
                padding: 10px;
            }
            .header h1 {
                font-size: 20px;
            }
            .content {
                padding: 20px;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>{{header}}</h1>
        </div>
        <div class="content">
            <p>Здравствуйте!</p>
            <p>{{mainText}}</p>
            {{#if code}}
            <div class="code">{{code}}</div>
            {{/if}}
            {{#if buttonLink}}
            <p style="text-align: center;">
                <a href="{{buttonLink}}" class="button">{{buttonText}}</a>
            </p>
            {{/if}}
            {{#if additionalText}}
            <p>{{additionalText}}</p>
            {{/if}}
        </div>
        <div class="footer">
            <p>С уважением,<br>Команда Nom-Nom AI</p>
            <small>Если вы не запрашивали это действие, пожалуйста, проигнорируйте это письмо.</small>
        </div>
    </div>
</body>
</html>
`;
